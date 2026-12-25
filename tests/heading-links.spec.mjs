import {expect,test} from '@playwright/test';
test('a reader copies a heading’s address and lands on it',async({page})=>{
  await page.goto('/game-starts');
  const heading=page.getByRole('heading',{name:'The Holy Sword',exact:true}).first();
  await expect(heading.locator('a')).toHaveAttribute('href','#the-holy-sword');
  await heading.locator('a').click();await expect(page).toHaveURL(/\/game-starts#the-holy-sword$/);
  await page.goto('/game-starts#the-cannibal-hunters');await expect(page.locator('#the-cannibal-hunters')).toBeInViewport();
});
for(const [path,id,heading] of [['/','skills','Skills'],['/about-kenshi','see-also','See also'],['/ru/catun','sources-and-history','Источники и история'],['/category/locations','c','C'],['/meitouclient/settings','display','Display']])
  test(path+'#'+id+' reaches its heading',async({page})=>{
    await page.goto(path+'#'+id);await expect(page.locator('[id="'+id+'"]')).toHaveCount(1);
    await expect(page.locator('main').getByRole('heading',{name:heading,exact:true}).first()).toBeInViewport();
  });
