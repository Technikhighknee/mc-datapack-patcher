particle minecraft:flame ~ ~ ~ 0.1 0.1 0.1 0 10 force @a
particle dragon_breath
say particle dust 1 0 0 1
particle dust 1 0 0 1 ~ ~ ~ 0 0 0 0 1
execute at @a run particle minecraft:dust 0.5 .25 1.0 10 ~ ~1 ~
particle dust_color_transition 1.0 0.0 0.0 0.5 0.0 1.0 0.5 ~ ~ ~ 0 0 0 0 1 normal @s
particle block minecraft:redstone_lamp[lit=true] ~ ~ ~ 1 1 1 0 20
particle falling_dust minecraft:sand ~ ~ ~
particle block_marker barrier ~ ~ ~
particle item minecraft:scute ~ ~ ~ 0 0 0 0.1 5
particle item stick{CustomModelData:4} ~ ~ ~ 0 0 0 0.1 5
particle sculk_charge 1.5 ~ ~ ~
particle shriek 10 ~ ~ ~
particle vibration 10 64 -3.5 20 ~ ~ ~
