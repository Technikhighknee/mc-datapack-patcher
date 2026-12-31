playsound minecraft:block.sand.wind ambient @a ~ ~ ~
playsound entity.leash_knot.break neutral @s
execute as @a at @s run playsound minecraft:entity.leash_knot.place neutral @s ~ ~ ~ 1 1.2
$playsound minecraft:block.sand.wind ambient $(player)
stopsound @a ambient minecraft:block.sand.wind
playsound minecraft:block.sand.break block @a
playsound mypack:sand.wind ambient @a
give @s stick[equippable={slot:"head",equip_sound:"minecraft:entity.leash_knot.place"}]
say block.sand.wind and #plays_ambient_desert_block_sounds sound nice
execute if block ~ ~-1 ~ #minecraft:plays_ambient_desert_block_sounds run say desert
execute unless block ~ ~-1 ~ #plays_ambient_desert_block_sounds run say no desert
execute if block ~ ~-1 ~ #ids:plays_ambient_desert_block_sounds run say custom
advancement revoke @a only minecraft:recipes/building_blocks/dye_red_bed
advancement grant @s only recipes/building_blocks/dye_light_blue_carpet
advancement grant @s only minecraft:recipes/building_blocks/dye_red_wool
