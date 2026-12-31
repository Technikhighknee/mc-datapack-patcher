playsound minecraft:block.dry_grass.ambient ambient @a ~ ~ ~
playsound item.lead.untied neutral @s
execute as @a at @s run playsound minecraft:item.lead.tied neutral @s ~ ~ ~ 1 1.2
$playsound minecraft:block.dry_grass.ambient ambient $(player)
stopsound @a ambient minecraft:block.dry_grass.ambient
playsound minecraft:block.sand.break block @a
playsound mypack:sand.wind ambient @a
give @s stick[equippable={slot:"head",equip_sound:"minecraft:item.lead.tied"}]
say block.sand.wind and #plays_ambient_desert_block_sounds sound nice
execute if block ~ ~-1 ~ #minecraft:triggers_ambient_desert_sand_block_sounds run say desert
execute unless block ~ ~-1 ~ #triggers_ambient_desert_sand_block_sounds run say no desert
execute if block ~ ~-1 ~ #ids:plays_ambient_desert_block_sounds run say custom
advancement revoke @a only minecraft:recipes/decorations/dye_red_bed
advancement grant @s only recipes/decorations/dye_light_blue_carpet
advancement grant @s only minecraft:recipes/building_blocks/dye_red_wool
