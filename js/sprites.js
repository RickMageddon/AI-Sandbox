// Builds every sprite used in the game (blocks, item icons, creatures) once at
// startup. Nothing here is loaded from an image file - it is all generated.
'use strict';

const SPRITES = { blocks: {}, items: {}, entities: {} };

function buildSprites() {
  const S = Sprites2D;

  SPRITES.blocks.grass = S.makeBlockSprite({ base: PALETTE.g, shade: PALETTE.G, light: PALETTE.g2, seed: 1 });
  // give grass a dirt bottom half so it visually sits on dirt
  (() => {
    const cnv = SPRITES.blocks.grass, ctx = cnv.getContext('2d');
    ctx.fillStyle = PALETTE.d;
    ctx.fillRect(0, cnv.height * 0.35, cnv.width, cnv.height * 0.65);
    ctx.fillStyle = PALETTE.G;
    ctx.fillRect(0, cnv.height * 0.3, cnv.width, cnv.height * 0.08);
  })();
  SPRITES.blocks.dirt = S.makeBlockSprite({ base: PALETTE.d, shade: PALETTE.D, light: PALETTE.d2, seed: 2 });
  SPRITES.blocks.stone = S.makeBlockSprite({ base: PALETTE.s, shade: PALETTE.S, light: PALETTE.s2, seed: 3 });
  SPRITES.blocks.sand = S.makeBlockSprite({ base: PALETTE.n, shade: PALETTE.N, light: PALETTE.n, seed: 4, speckle: 0.1 });
  SPRITES.blocks.wood = S.makeLogSprite();
  SPRITES.blocks.leaves = S.makeLeavesSprite(16, 2, 5);
  SPRITES.blocks.planks = S.makePlanksSprite();
  SPRITES.blocks.brick = S.makeBrickSprite();
  SPRITES.blocks.coalOre = S.makeOreSprite({ base: PALETTE.s, shade: PALETTE.S, ore: PALETTE.coal, oreShade: PALETTE.coalD, seed: 11 });
  SPRITES.blocks.ironOre = S.makeOreSprite({ base: PALETTE.s, shade: PALETTE.S, ore: PALETTE.iron, oreShade: PALETTE.ironD, seed: 12 });
  SPRITES.blocks.goldOre = S.makeOreSprite({ base: PALETTE.s, shade: PALETTE.S, ore: PALETTE.gold, oreShade: PALETTE.goldD, seed: 13 });
  SPRITES.blocks.diamondOre = S.makeOreSprite({ base: PALETTE.s, shade: PALETTE.S, ore: PALETTE.gem, oreShade: PALETTE.gemD, seed: 14, blobs: 3 });
  SPRITES.blocks.torch = S.makeTorchSprite();
  SPRITES.blocks.table = S.makeTableSprite();
  SPRITES.blocks.furnace = S.makeFurnaceSprite();
  SPRITES.blocks.water = S.makeWaterSprite();
  SPRITES.blocks.bedrock = S.makeBlockSprite({ base: PALETTE.bed, shade: PALETTE.bedD, light: PALETTE.bed, seed: 20, speckle: 0.25 });

  // item icons for non-block materials
  SPRITES.items.ironBar = S.makeBarIcon(PALETTE.iron, PALETTE.ironD);
  SPRITES.items.goldBar = S.makeBarIcon(PALETTE.gold, PALETTE.goldD);
  SPRITES.items.bone = S.makeBoneIcon();
  SPRITES.items.rottenFlesh = S.makeBlockSprite({ base: PALETTE.zGreen, shade: PALETTE.zGreenD, light: '#7ea866', seed: 21, speckle: 0.35 });

  // tools & weapons
  SPRITES.items.woodPickaxe = S.makePickaxeIcon(PALETTE.p);
  SPRITES.items.woodAxe = S.makeAxeIcon(PALETTE.p);
  SPRITES.items.woodSword = S.makeSwordIcon(PALETTE.p);
  SPRITES.items.stonePickaxe = S.makePickaxeIcon(PALETTE.s);
  SPRITES.items.stoneAxe = S.makeAxeIcon(PALETTE.s);
  SPRITES.items.stoneSword = S.makeSwordIcon(PALETTE.s2);
  SPRITES.items.ironPickaxe = S.makePickaxeIcon(PALETTE.iron);
  SPRITES.items.ironSword = S.makeSwordIcon(PALETTE.iron);
  SPRITES.items.goldPickaxe = S.makePickaxeIcon(PALETTE.gold);
  SPRITES.items.boneSword = S.makeSwordIcon(PALETTE.bone);
  SPRITES.items.gemSword = S.makeSwordIcon(PALETTE.gem);

  // creatures - two walk frames + idle for player/zombie/skeleton
  const humanoidFrames = (colors) => ([
    S.makeHumanoidSprite({ ...colors, step: 0, scale: 3 }),
    S.makeHumanoidSprite({ ...colors, step: 1, scale: 3 }),
    S.makeHumanoidSprite({ ...colors, step: -1, scale: 3 }),
  ]);

  SPRITES.entities.player = humanoidFrames({
    skin: PALETTE.skin, torso: PALETTE.shirtBlue, torsoShade: PALETTE.shirtBlueD,
    legs: PALETTE.pants, legsShade: '#26263c', eyeColor: '#1a1208', capColor: PALETTE.hair,
  });
  SPRITES.entities.zombie = humanoidFrames({
    skin: PALETTE.zGreen, torso: PALETTE.zShirt, torsoShade: PALETTE.zShirtD,
    legs: PALETTE.zGreenD, legsShade: '#2a3f22', eyeColor: '#000000', capColor: PALETTE.zGreenD,
  });
  SPRITES.entities.skeleton = humanoidFrames({
    skin: PALETTE.bone, torso: PALETTE.bone, torsoShade: PALETTE.boneD,
    legs: PALETTE.bone, legsShade: PALETTE.boneD, eyeColor: PALETTE.eyeRed, capColor: null,
  });

  SPRITES.entities.flyingEye = S.makeFlyingEyeSprite(16, 3);
  SPRITES.entities.arrow = S.makeArrowSprite(2);
}
