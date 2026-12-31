give @s minecraft:sign{BlockEntityTag:{id:"minecraft:sign",Text1:"\"sign\""}} 1
give @s rose_red 3
clear @s minecraft:cactus_green
replaceitem entity @s armor.head sign 1
replaceitem block 0 64 0 container.3 minecraft:stone_slab 2
setblock 0 64 0 sign[rotation=4]{Text1:"{\"text\":\"sign\"}"}
setblock 0 64 0 minecraft:wall_sign[facing=north]
fill 0 64 0 3 64 3 minecraft:stone_slab[type=double] replace minecraft:wall_sign
clone 0 64 0 3 64 3 10 64 10 filtered sign
execute as @a unless block ~ ~ ~ stone_slab[type=top] run setblock ~ ~ ~ sign
execute if entity @s[nbt={SelectedItem:{id:"minecraft:dandelion_yellow"}}] run say sign and rose_red
particle block minecraft:stone_slab ~ ~ ~ 0 0 0 0 1
particle minecraft:item rose_red ~ ~ ~ 0 0 0 0 1
recipe give @a minecraft:light_gray_dye_from_ink_bonemeal
recipe take @a cactus_green
scoreboard objectives add dyes minecraft.used:minecraft.rose_red
scoreboard objectives add signs minecraft.mined:minecraft.sign
summon falling_block ~ ~ ~ {BlockState:{Name:"minecraft:stone_slab",Properties:{type:"top"}},Time:1}
summon mooshroom ~ ~ ~ {DeathLootTable:"minecraft:entities/mushroom_cow"}
setblock 0 64 0 chest{LootTable:"minecraft:chests/village_blacksmith",Items:[{Slot:0b,id:"minecraft:cactus_green",Count:1b}]}
give @s stick{CanPlaceOn:["minecraft:wall_sign"],CanDestroy:["stone_slab"]}
tellraw @a {"translate":"item.minecraft.rose_red"}
