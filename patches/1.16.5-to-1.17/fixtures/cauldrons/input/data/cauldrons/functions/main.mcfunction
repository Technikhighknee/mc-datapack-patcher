setblock ~ ~ ~ cauldron
setblock ~ ~ ~ cauldron[level=0]
setblock ~ ~ ~ minecraft:cauldron[level=3]
fill ~ ~ ~ ~1 ~ ~1 cauldron[ level = 2 ] replace cauldron
execute if block ~ ~ ~ minecraft:cauldron run say any cauldron
execute unless block ~ ~ ~ minecraft:cauldron[level=0] if block ~ ~1 ~ air run say cauldron[level=3]
execute if block ~ ~ ~ minecraft:cauldron[level=1] run say almost empty
summon falling_block ~ ~2 ~ {BlockState:{Name:"minecraft:cauldron",Properties:{level:"3"}},Time:1}
summon falling_block ~ ~2 ~ {BlockState:{Name:"minecraft:cauldron",Properties:{level:"0"}},Time:1}
give @p bucket{CanPlaceOn:["cauldron","minecraft:cauldron[level=3]"]}
give @p cauldron
setblock ~ ~ ~ structure_block
setblock ~ ~ ~ structure_block{mode:"LOAD"}
setblock ~ ~ ~ structure_block[mode=corner]
execute if block ~ ~ ~ structure_block run say structure
clone ~ ~ ~ ~1 ~ ~1 ~ ~5 ~ filtered cauldron
particle block cauldron[level=3] ~ ~ ~
give @p bucket{CanDestroy:["minecraft:cauldron[level=0]","cauldron"],BlockEntityTag:{id:"minecraft:cauldron"}}
execute as @e[type=falling_block,nbt={BlockState:{Name:"minecraft:cauldron",Properties:{level:"2"}}}] run kill @s
