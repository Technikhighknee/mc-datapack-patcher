give @s minecraft:oak_sign{BlockEntityTag:{id:"minecraft:sign",Text1:"\"sign\""}} 1
give @s red_dye 3
clear @s minecraft:green_dye
replaceitem entity @s armor.head oak_sign 1
replaceitem block 0 64 0 container.3 minecraft:smooth_stone_slab 2
setblock 0 64 0 oak_sign[rotation=4]{Text1:"{\"text\":\"sign\"}"}
setblock 0 64 0 minecraft:oak_wall_sign[facing=north]
fill 0 64 0 3 64 3 minecraft:smooth_stone_slab[type=double] replace minecraft:oak_wall_sign
clone 0 64 0 3 64 3 10 64 10 filtered oak_sign
execute as @a unless block ~ ~ ~ smooth_stone_slab[type=top] run setblock ~ ~ ~ oak_sign
execute if entity @s[nbt={SelectedItem:{id:"minecraft:yellow_dye"}}] run say sign and rose_red
particle block minecraft:smooth_stone_slab ~ ~ ~ 0 0 0 0 1
particle minecraft:item red_dye ~ ~ ~ 0 0 0 0 1
recipe give @a minecraft:light_gray_dye_from_black_white_dye
recipe take @a green_dye
scoreboard objectives add dyes minecraft.used:minecraft.red_dye
scoreboard objectives add signs minecraft.mined:minecraft.oak_sign
summon falling_block ~ ~ ~ {BlockState:{Name:"minecraft:smooth_stone_slab",Properties:{type:"top"}},Time:1}
summon mooshroom ~ ~ ~ {DeathLootTable:"minecraft:entities/mooshroom"}
setblock 0 64 0 chest{LootTable:"minecraft:chests/village/village_weaponsmith",Items:[{Slot:0b,id:"minecraft:green_dye",Count:1b}]}
give @s stick{CanPlaceOn:["minecraft:oak_wall_sign"],CanDestroy:["smooth_stone_slab"]}
tellraw @a {"translate":"item.minecraft.red_dye"}
