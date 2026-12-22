using System.Numerics;
using Meitou.Content;
using Meitou.Data;
using Meitou.Data.Characters;
using Meitou.Data.Ogre;
using Meitou.Game.Rendering.Characters;
using Meitou.Game.Rendering.Frame;
using Meitou.Game.Rendering.Gpu;
using Meitou.Game.Rendering.Gpu.Core;
using Meitou.Game.Rendering.Post;

namespace KenshiWiki.FcsExport;

/// <summary>
/// The engine's character stage: draws one character at a time, whole or its head.
/// </summary>
sealed class CharacterStage : IDisposable
{
    const int Size = 640;

    /// <summary>How far the camera stands: far enough that a face is not stretched.</summary>
    const float Distance = 60;

    readonly VulkanDevice _device;
    readonly GpuContext _ctx;
    readonly CharacterRenderer _characters;
    List<CharacterInstance> _shown = [];
    long _key = 1;

    public CharacterStage(GameInstall install, GameDatabase db, AssetLocator assets)
    {
        _device = VulkanDevice.Create(new VulkanDeviceOptions { Validation = false });
        _ctx = new GpuContext(_device);
        _characters = new CharacterRenderer(_ctx, install, db, assets) { LoadBudget = 0 };
        _characters.Source = list => { foreach (var c in _shown) list.Add(c); };
        _characters.Look = PreviewLook.Of(new PostOptions()) with { Enhanced = true, Supersample = 2, Studio = true };
    }

    public void Dispose()
    {
        _characters.Dispose();
        _ctx.Dispose();
        _device.Dispose();
    }

    void Show(CharacterAppearance look, IReadOnlyList<CharacterPose> pose) =>
        _shown = [new CharacterInstance(++_key, look, Vector3.Zero, 0, pose) { Hidden = true, FullRateAnimation = true, IsPlayer = true }];

    /// <summary>The whole character; null when nothing of it is drawn.</summary>
    public Picture? Whole(CharacterAppearance look, IReadOnlyList<CharacterPose> pose)
    {
        Show(look, pose);

        // Wide first, to find how much of the frame the body takes; then again with the camera's lens set to it.
        float distance = Distance, field = 0.9f;
        Picture? wide = null;
        for (int attempt = 0; attempt < 4; attempt++)
        {
            wide = Frame(distance, field, 256);
            if (wide.Bounds() is not { } b) return null;
            if (b.X > 1 && b.Y > 1 && b.Right < 255 && b.Bottom < 255) break;
            distance *= 2;
        }
        var box = wide!.Bounds()!.Value;
        // The stage's camera looks at a fixed point: the lens takes in the box's farthest edge from the middle.
        float half = new[] { 128 - box.X, box.Right - 128, 128 - box.Y, box.Bottom - 128 }.Max() / 128f;
        float tight = 2 * MathF.Atan(MathF.Tan(field / 2) * MathF.Min(half * 1.06f, 1));
        return Frame(distance, tight, Size).Trimmed(6);
    }

    /// <summary>The head and neck, framed as the game frames the race's portraits but with more room round the top, for horns and crests, once for each turn of the camera round it (0: from the front).</summary>
    public List<Picture> Head(CharacterAppearance look, IReadOnlyList<CharacterPose> pose, params float[] yaws)
    {
        Show(look, pose);

        // The game's portrait camera is nearer, with a lens of 25 degrees: its width from here, and more of it. The bottom edge stays the game's.
        const float room = 1.45f;
        const int size = 800;
        float width = look.Race.GetFloat("portrait distance") * room * MathF.Tan(12.5f * MathF.PI / 180);
        float field = 2 * MathF.Atan(width / Distance);
        return [.. yaws.Select(yaw => Frame(Distance, field, size, head: true, yaw, elevation: 0).Top((int)(size * (1 + 1 / room) / 2)).Trimmed(6))];
    }

    Picture Frame(float distance, float field, int size, bool head = false, float yaw = 0.45f, float elevation = 0.1f)
    {
        _characters.StageRequest = new EditorStageRequest(_key, size, size, yaw, elevation, distance, head, field, ShiftX: 0);
        for (int frame = 0, ready = 0; frame < 200; frame++)
        {
            _ctx.BeginFrame();
            _characters.SetView(size, size, field);
            _characters.Update(Vector3.Zero);
            _characters.DrawStage();
            _characters.ResolveStage();
            _ctx.Finish();
            if (!_characters.ContentPending && ++ready > 1) break;
        }
        var texture = _characters.StageTexture!.Value.Texture;
        return Picture.FromBottomUp(_ctx.ReadBack(texture, 4), size, size);
    }
}
