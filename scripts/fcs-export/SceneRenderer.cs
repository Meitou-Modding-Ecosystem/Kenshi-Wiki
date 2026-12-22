using System.Numerics;
using Meitou.Game.Rendering.Objects;

namespace KenshiWiki.FcsExport;

/// <summary>One mesh part placed in a scene, with its look.</summary>
sealed record Placed(MeshPart Part, Matrix4x4 Transform, SurfaceMaterial? Material);

/// <summary>Where the camera looks from: turned about the up axis, then raised, in degrees.</summary>
readonly record struct Angle(float Yaw, float Pitch);

/// <summary>
/// Draws a few meshes on the processor: a perspective camera round the scene's middle, one shadowed light over the camera's left shoulder and a soft
/// light from above and below. No graphics card is needed, and the same input gives the same picture.
/// </summary>
sealed class SceneRenderer(Texture.Cache textures)
{
    const int Shadow = 1024;
    const float Field = 28 * MathF.PI / 180;

    struct Corner
    {
        public Vector3 World, Normal, Screen;   // Screen.Z is 1 / depth
        public Vector2 Uv;
        public Vector4 Colour;
    }

    /// <summary>The picture, <paramref name="size"/> pixels at most each way, trimmed to what is drawn; null when nothing is.</summary>
    public Picture? Draw(IReadOnlyList<Placed> scene, int size, Angle angle)
    {
        int big = size * 2;
        if (Frame(scene, angle, big) is not { } camera) return null;

        var right = new Vector3(camera.View.M11, camera.View.M21, camera.View.M31);
        var up = new Vector3(camera.View.M12, camera.View.M22, camera.View.M32);
        var back = new Vector3(camera.View.M13, camera.View.M23, camera.View.M33);
        var light = Vector3.Normalize(right * -0.55f + up * 0.75f + back * 0.65f + Vector3.UnitY * 0.45f);

        var shadow = new ShadowMap(scene, light, textures);
        var depth = new float[big * big];
        var colour = new Vector3[big * big];
        foreach (var placed in scene) Raster(placed, camera, big, depth, colour, light, shadow);
        return Finish(depth, colour, big, size);
    }

    readonly record struct Camera(Matrix4x4 View, float Scale, Vector2 Shift, Vector3 Eye);

    /// <summary>The camera that takes the whole scene in.</summary>
    static Camera? Frame(IReadOnlyList<Placed> scene, Angle angle, int big)
    {
        var min = new Vector3(float.MaxValue);
        var max = new Vector3(float.MinValue);
        foreach (var p in scene)
            foreach (var v in p.Part.Positions)
            {
                var w = Vector3.Transform(v, p.Transform);
                if (!float.IsFinite(w.X + w.Y + w.Z)) continue;
                (min, max) = (Vector3.Min(min, w), Vector3.Max(max, w));
            }
        if (min.X > max.X) return null;

        var middle = (min + max) / 2;
        float radius = MathF.Max((max - min).Length() / 2, 1e-3f);
        var turn = Quaternion.CreateFromAxisAngle(Vector3.UnitY, angle.Yaw * MathF.PI / 180)
            * Quaternion.CreateFromAxisAngle(Vector3.UnitX, -angle.Pitch * MathF.PI / 180);
        var eye = middle + Vector3.Transform(new Vector3(0, 0, radius / MathF.Sin(Field / 2)), turn);
        var view = Matrix4x4.CreateLookAt(eye, middle, Vector3.Transform(Vector3.UnitY, turn));

        var lo = new Vector2(float.MaxValue);
        var hi = new Vector2(float.MinValue);
        foreach (var p in scene)
        {
            var m = p.Transform * view;
            foreach (var v in p.Part.Positions)
            {
                var c = Vector3.Transform(v, m);
                if (!(c.Z < 0)) continue;
                var s = new Vector2(c.X, c.Y) / -c.Z;
                (lo, hi) = (Vector2.Min(lo, s), Vector2.Max(hi, s));
            }
        }
        if (lo.X > hi.X) return null;
        float scale = (big - 12) / MathF.Max(MathF.Max(hi.X - lo.X, hi.Y - lo.Y), 1e-6f);
        return new Camera(view, scale, (lo + hi) / 2, eye);
    }

    void Raster(Placed placed, Camera camera, int big, float[] depth, Vector3[] colour, Vector3 light, ShadowMap shadow)
    {
        var part = placed.Part;
        var shader = new Shader(placed.Material, textures, part.Colours is not null, light, camera.Eye, shadow);
        Matrix4x4.Invert(placed.Transform, out var inverse);
        var normals = Matrix4x4.Transpose(inverse);
        var corners = new Corner[part.Positions.Length];
        for (int i = 0; i < corners.Length; i++)
        {
            ref var c = ref corners[i];
            c.World = Vector3.Transform(part.Positions[i], placed.Transform);
            var s = Vector3.Transform(c.World, camera.View);
            float w = 1 / MathF.Max(-s.Z, 1e-4f);
            c.Screen = new Vector3((s.X * w - camera.Shift.X) * camera.Scale + big / 2f, big / 2f - (s.Y * w - camera.Shift.Y) * camera.Scale, w);
            var n = Vector3.TransformNormal(part.Normals[i], normals);
            c.Normal = n.LengthSquared() > 1e-20f ? Vector3.Normalize(n) : Vector3.UnitY;
            c.Uv = part.Uvs[i];
            c.Colour = part.Colours is { } colours ? colours[i] : Vector4.One;
        }

        for (int i = 0; i + 2 < part.Indices.Length; i += 3)
            Triangle(in corners[part.Indices[i]], in corners[part.Indices[i + 1]], in corners[part.Indices[i + 2]], shader, big, depth, colour);
    }

    static void Triangle(in Corner a, in Corner b, in Corner c, Shader shader, int big, float[] depth, Vector3[] colour)
    {
        float area = (b.Screen.X - a.Screen.X) * (c.Screen.Y - a.Screen.Y) - (b.Screen.Y - a.Screen.Y) * (c.Screen.X - a.Screen.X);
        if (!(MathF.Abs(area) > 1e-6f)) return;
        int x0 = Math.Max((int)MathF.Min(a.Screen.X, MathF.Min(b.Screen.X, c.Screen.X)), 0), x1 = Math.Min((int)MathF.Max(a.Screen.X, MathF.Max(b.Screen.X, c.Screen.X)) + 1, big - 1);
        int y0 = Math.Max((int)MathF.Min(a.Screen.Y, MathF.Min(b.Screen.Y, c.Screen.Y)), 0), y1 = Math.Min((int)MathF.Max(a.Screen.Y, MathF.Max(b.Screen.Y, c.Screen.Y)) + 1, big - 1);
        if (x0 > x1 || y0 > y1) return;

        shader.Begin(a.World, b.World, c.World, a.Uv, b.Uv, c.Uv, MathF.Abs(area));
        float over = 1 / area;
        for (int y = y0; y <= y1; y++)
            for (int x = x0; x <= x1; x++)
            {
                float px = x + 0.5f, py = y + 0.5f;
                float wb = ((px - a.Screen.X) * (c.Screen.Y - a.Screen.Y) - (py - a.Screen.Y) * (c.Screen.X - a.Screen.X)) * over;
                float wc = ((b.Screen.X - a.Screen.X) * (py - a.Screen.Y) - (b.Screen.Y - a.Screen.Y) * (px - a.Screen.X)) * over;
                float wa = 1 - wb - wc;
                if (wa < 0 || wb < 0 || wc < 0) continue;
                float w = wa * a.Screen.Z + wb * b.Screen.Z + wc * c.Screen.Z;
                int at = y * big + x;
                if (w <= depth[at]) continue;

                (wa, wb, wc) = (wa * a.Screen.Z / w, wb * b.Screen.Z / w, wc * c.Screen.Z / w);
                var shaded = shader.Shade(a.World * wa + b.World * wb + c.World * wc, a.Normal * wa + b.Normal * wb + c.Normal * wc,
                    a.Uv * wa + b.Uv * wb + c.Uv * wc, a.Colour * wa + b.Colour * wb + c.Colour * wc);
                if (shaded is not { } lit) continue;
                depth[at] = w;
                colour[at] = lit;
            }
    }

    /// <summary>Corners darkened, exposed by the picture's own brightness, averaged down and cut to its edges.</summary>
    static Picture? Finish(float[] depth, Vector3[] colour, int big, int size)
    {
        double sum = 0;
        int covered = 0;
        for (int i = 0; i < depth.Length; i++)
            if (depth[i] > 0) { sum += Math.Log(1e-3 + Vector3.Dot(colour[i], new Vector3(0.2126f, 0.7152f, 0.0722f))); covered++; }
        if (covered == 0) return null;
        float gain = Math.Clamp(0.17f / (float)Math.Exp(sum / covered), 0.75f, 3.2f);

        var pixels = new byte[size * size * 4];
        for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                var total = Vector3.Zero;
                int n = 0;
                for (int k = 0; k < 4; k++)
                {
                    int at = (y * 2 + (k >> 1)) * big + x * 2 + (k & 1);
                    if (depth[at] <= 0) continue;
                    total += Tone(colour[at] * (gain * Open(depth, big, x * 2 + (k & 1), y * 2 + (k >> 1))));
                    n++;
                }
                if (n == 0) continue;
                total /= n;
                int o = (y * size + x) * 4;
                (pixels[o], pixels[o + 1], pixels[o + 2], pixels[o + 3]) = (Byte(total.X), Byte(total.Y), Byte(total.Z), (byte)(n * 255 / 4));
            }
        return new Picture(pixels, size, size).Trimmed(2);
    }

    static byte Byte(float v) => (byte)Math.Clamp(v * 255 + 0.5f, 0, 255);

    static Vector3 Tone(Vector3 c)
    {
        c = (c * (c * 2.51f + new Vector3(0.03f))) / (c * (c * 2.43f + new Vector3(0.59f)) + new Vector3(0.14f));
        c = Vector3.Clamp(c, Vector3.Zero, Vector3.One);
        return new Vector3(MathF.Pow(c.X, 1 / 2.2f), MathF.Pow(c.Y, 1 / 2.2f), MathF.Pow(c.Z, 1 / 2.2f));
    }

    static readonly (int X, int Y)[] Around = [.. Enumerable.Range(0, 12).Select(i => (i * 2.4f, 3 + i * 1.6f)).Select(t => ((int)(MathF.Cos(t.Item1) * t.Item2), (int)(MathF.Sin(t.Item1) * t.Item2)))];

    /// <summary>How open the surface is to its surroundings on the screen, 0.45 to 1.</summary>
    static float Open(float[] depth, int big, int x, int y)
    {
        float here = 1 / depth[y * big + x];
        float reach = here * 0.02f, hidden = 0;
        foreach (var (dx, dy) in Around)
        {
            int nx = x + dx, ny = y + dy;
            int mx = x - dx, my = y - dy;
            if (nx < 0 || ny < 0 || nx >= big || ny >= big || mx < 0 || my < 0 || mx >= big || my >= big) continue;
            float a = depth[ny * big + nx], b = depth[my * big + mx];
            if (a <= 0 || b <= 0) continue;
            // A dent: the middle lies behind the line between two opposite points.
            float dent = here - (1 / a + 1 / b) / 2;
            hidden += Math.Clamp(dent / reach, 0, 1) * (dent > reach * 3 ? 0.4f : 1);
        }
        return 1 - 0.55f * MathF.Min(hidden / 6, 1);
    }

    /// <summary>
    /// One part's look: the game's own rules for its maps (tiling, two blended sets, planar mapping, cut-outs, vertex colours), lit simply.
    /// </summary>
    sealed class Shader(SurfaceMaterial? material, Texture.Cache textures, bool colours, Vector3 light, Vector3 eye, ShadowMap shadow)
    {
        readonly Texture? _diffuse = textures.Get(material?.Diffuse), _normal = textures.Get(material?.Normal);
        readonly Texture? _diffuse2 = textures.Get(material?.Diffuse2), _normal2 = textures.Get(material?.Normal2);
        readonly bool _dual = material?.Diffuse2 is not null && colours;
        readonly bool _planar = material?.Triplanar ?? false;
        readonly Vector2 _tile = material is { } m && m.Tile.X != 0 && m.Tile.Y != 0 ? m.Tile : Vector2.One;
        Vector3 _tangent, _binormal;
        int _level, _normalLevel;

        const float PlanarScale = 1 / 5000f;

        public void Begin(Vector3 a, Vector3 b, Vector3 c, Vector2 ua, Vector2 ub, Vector2 uc, float pixels)
        {
            Vector3 e1 = b - a, e2 = c - a;
            Vector2 d1 = ub - ua, d2 = uc - ua;
            float det = d1.X * d2.Y - d1.Y * d2.X;
            float covered = MathF.Abs(det) * MathF.Abs(_tile.X * _tile.Y);
            if (_planar) covered = Vector3.Cross(e1, e2).Length() * PlanarScale * PlanarScale * MathF.Abs(_tile.X * _tile.Y);
            _level = Level(_diffuse, covered, pixels);
            _normalLevel = Level(_normal, covered, pixels);
            if (MathF.Abs(det) < 1e-12f) { _tangent = Vector3.Zero; return; }
            _tangent = (e1 * d2.Y - e2 * d1.Y) / det;
            _binormal = (e2 * d1.X - e1 * d2.X) / det;
        }

        static int Level(Texture? texture, float covered, float pixels) =>
            texture is null ? 0 : (int)MathF.Max(0, 0.5f * MathF.Log2(MathF.Max(covered * texture.Size * texture.Size / MathF.Max(pixels, 1e-3f), 1e-6f)) + 0.2f);

        Vector4 Map(Texture? texture, Vector2 uv, Vector3 world, Vector3 n, int level, Vector4 none)
        {
            if (texture is null) return none;
            if (!_planar) return texture.Sample(uv * _tile, level);
            var w = Vector3.Abs(n);
            w /= w.X + w.Y + w.Z;
            var p = world * PlanarScale;
            return texture.Sample(new Vector2(p.Z, p.Y) * _tile, level) * w.X + texture.Sample(new Vector2(p.X, p.Z) * _tile, level) * w.Y
                + texture.Sample(new Vector2(p.X, p.Y) * _tile, level) * w.Z;
        }

        static readonly Vector4 Flat = new(0.5f, 0.5f, 1, 1);

        public Vector3? Shade(Vector3 world, Vector3 normal, Vector2 uv, Vector4 vertex)
        {
            var n = Vector3.Normalize(normal);
            var toEye = Vector3.Normalize(eye - world);
            if (Vector3.Dot(n, toEye) < 0) n = -n;

            float blend = _dual ? 1 - vertex.W : 0;
            var baseColour = Map(_diffuse, uv, world, n, _level, new Vector4(0.6f, 0.58f, 0.55f, 0.2f));
            var bump = Map(_normal, uv, world, n, _normalLevel, Flat);
            if (blend > 0)
            {
                baseColour = Vector4.Lerp(baseColour, Map(_diffuse2, uv, world, n, _level, baseColour), blend);
                bump = Vector4.Lerp(bump, Map(_normal2, uv, world, n, _normalLevel, bump), blend);
            }

            if (material is { AlphaThreshold: > 0 })
            {
                float alpha = material.Alpha switch
                {
                    AlphaSource.DiffuseAlpha => baseColour.W,
                    AlphaSource.NormalAlpha => _normal is null ? 1 : bump.W,
                    AlphaSource.DiffuseChannel => baseColour[material.AlphaChannel],
                    _ => 1,
                };
                if (alpha < material.AlphaThreshold) return null;
            }

            var albedo = new Vector3(baseColour.X, baseColour.Y, baseColour.Z);
            if (material is { GreyChannel: >= 0 }) albedo = new Vector3(baseColour[material.GreyChannel]) * material.Tint * 1.6f;
            if (colours && material is { VertexColours: true }) albedo *= new Vector3(vertex.X, vertex.Y, vertex.Z);
            albedo = new Vector3(MathF.Pow(albedo.X, 2.2f), MathF.Pow(albedo.Y, 2.2f), MathF.Pow(albedo.Z, 2.2f));

            float flatFacing = Vector3.Dot(n, light);
            if (_normal is not null && !_planar && _tangent.LengthSquared() > 1e-16f)
            {
                var t = _tangent - n * Vector3.Dot(n, _tangent);
                var b = _binormal - n * Vector3.Dot(n, _binormal);
                if (t.LengthSquared() > 1e-16f && b.LengthSquared() > 1e-16f)
                {
                    var tn = _normal.Swizzled ? new Vector3(bump.W * 2 - 1, bump.Y * 2 - 1, 0) : new Vector3(bump.X, bump.Y, bump.Z) * 2 - Vector3.One;
                    if (_normal.Swizzled) tn.Z = MathF.Sqrt(MathF.Max(0, 1 - tn.X * tn.X - tn.Y * tn.Y));
                    var bent = Vector3.Normalize(t) * tn.X + Vector3.Normalize(b) * tn.Y + n * MathF.Max(tn.Z, 0.1f);
                    n = Vector3.Normalize(bent);
                }
            }

            if (material is { Emissive: true }) return albedo * 2.2f;

            float facing = MathF.Max(Vector3.Dot(n, light), 0);
            float lit = facing > 0 && flatFacing > -0.2f ? shadow.Lit(world, flatFacing) : 0;
            var sky = Vector3.Lerp(new Vector3(0.30f, 0.26f, 0.22f), new Vector3(0.50f, 0.54f, 0.60f), n.Y * 0.5f + 0.5f);
            float gloss = material is { Alpha: AlphaSource.DiffuseAlpha or AlphaSource.DiffuseChannel } or null || _diffuse is null ? 0.15f : baseColour.W;
            float shine = MathF.Pow(MathF.Max(Vector3.Dot(n, Vector3.Normalize(light + toEye)), 0), 8 + gloss * 60) * gloss * gloss * 0.6f;
            return albedo * (sky + new Vector3(1.75f, 1.66f, 1.5f) * (facing * lit)) + new Vector3(shine * lit);
        }
    }

    /// <summary>
    /// The scene's depth seen from the light, for its shadows.
    /// </summary>
    sealed class ShadowMap
    {
        readonly float[] _depth = new float[Shadow * Shadow];
        readonly Matrix4x4 _view;
        readonly Vector3 _min;
        readonly float _scale, _bias;

        public ShadowMap(IReadOnlyList<Placed> scene, Vector3 light, Texture.Cache textures)
        {
            _view = Matrix4x4.CreateLookAt(light, Vector3.Zero, MathF.Abs(light.Y) > 0.98f ? Vector3.UnitX : Vector3.UnitY);
            var min = new Vector3(float.MaxValue);
            var max = new Vector3(float.MinValue);
            var all = new List<(Vector3[] P, MeshPart Part, Texture? Cut, SurfaceMaterial? Material)>();
            foreach (var placed in scene)
            {
                var m = placed.Transform * _view;
                var points = new Vector3[placed.Part.Positions.Length];
                for (int i = 0; i < points.Length; i++)
                {
                    points[i] = Vector3.Transform(placed.Part.Positions[i], m);
                    (min, max) = (Vector3.Min(min, points[i]), Vector3.Max(max, points[i]));
                }
                var cut = placed.Material is { AlphaThreshold: > 0 } c ? textures.Get(c.Alpha == AlphaSource.NormalAlpha ? c.Normal : c.Diffuse) : null;
                all.Add((points, placed.Part, cut, placed.Material));
            }
            _min = min;
            float width = MathF.Max(MathF.Max(max.X - min.X, max.Y - min.Y), 1e-4f);
            _scale = (Shadow - 4) / width;
            _bias = width / Shadow * 2.5f;
            Array.Fill(_depth, float.MinValue);
            foreach (var (points, part, cut, material) in all) Raster(points, part, cut, material);
        }

        void Raster(Vector3[] points, MeshPart part, Texture? cut, SurfaceMaterial? material)
        {
            for (int i = 0; i + 2 < part.Indices.Length; i += 3)
            {
                var (ia, ib, ic) = (part.Indices[i], part.Indices[i + 1], part.Indices[i + 2]);
                Vector3 a = (points[ia] - _min) * _scale, b = (points[ib] - _min) * _scale, c = (points[ic] - _min) * _scale;
                float area = (b.X - a.X) * (c.Y - a.Y) - (b.Y - a.Y) * (c.X - a.X);
                if (!(MathF.Abs(area) > 1e-9f)) continue;
                int x0 = (int)MathF.Min(a.X, MathF.Min(b.X, c.X)), x1 = (int)MathF.Max(a.X, MathF.Max(b.X, c.X)) + 1;
                int y0 = (int)MathF.Min(a.Y, MathF.Min(b.Y, c.Y)), y1 = (int)MathF.Max(a.Y, MathF.Max(b.Y, c.Y)) + 1;
                for (int y = Math.Max(y0, 0); y <= Math.Min(y1, Shadow - 1); y++)
                    for (int x = Math.Max(x0, 0); x <= Math.Min(x1, Shadow - 1); x++)
                    {
                        float px = x + 0.5f, py = y + 0.5f;
                        float wb = ((px - a.X) * (c.Y - a.Y) - (py - a.Y) * (c.X - a.X)) / area, wc = ((b.X - a.X) * (py - a.Y) - (b.Y - a.Y) * (px - a.X)) / area;
                        float wa = 1 - wb - wc;
                        if (wa < 0 || wb < 0 || wc < 0) continue;
                        float z = wa * a.Z + wb * b.Z + wc * c.Z;
                        ref float held = ref _depth[y * Shadow + x];
                        if (z <= held) continue;
                        if (cut is not null)
                        {
                            var uv = part.Uvs[ia] * wa + part.Uvs[ib] * wb + part.Uvs[ic] * wc;
                            var t = cut.Sample(uv * material!.Tile, 1);
                            if ((material.Alpha == AlphaSource.DiffuseChannel ? t[material.AlphaChannel] : t.W) < material.AlphaThreshold) continue;
                        }
                        held = z;
                    }
            }
        }

        /// <summary>How much of the light reaches a point, 0 to 1.</summary>
        public float Lit(Vector3 world, float facing)
        {
            var p = (Vector3.Transform(world, _view) - _min) * _scale;
            float bias = _bias * _scale * (1 + 2.5f * (1 - Math.Clamp(facing, 0, 1)));
            int lit = 0;
            for (int dy = -1; dy <= 1; dy++)
                for (int dx = -1; dx <= 1; dx++)
                {
                    int x = (int)(p.X + dx * 1.3f), y = (int)(p.Y + dy * 1.3f);
                    if (x < 0 || y < 0 || x >= Shadow || y >= Shadow || _depth[y * Shadow + x] <= p.Z + bias) lit++;
                }
            return lit / 9f;
        }
    }
}
