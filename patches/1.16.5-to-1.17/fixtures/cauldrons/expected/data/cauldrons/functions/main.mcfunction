setblock ~ ~ ~ cauldron
setblock ~ ~ ~ cauldron
setblock ~ ~ ~ minecraft:water_cauldron[level=3]
fill ~ ~ ~ ~1 ~ ~1 water_cauldron[ level = 2 ] replace #minecraft:cauldrons
execute if block ~ ~ ~ #minecraft:cauldrons run say any cauldron
execute unless block ~ ~ ~ minecraft:cauldron if block ~ ~1 ~ air run say cauldron[level=3]
execute if block ~ ~ ~ minecraft:water_cauldron[level=1] run say almost empty
summon falling_block ~ ~2 ~ {BlockState:{Name:"minecraft:water_cauldron",Properties:{level:"3"}},Time:1}
summon falling_block ~ ~2 ~ {BlockState:{Name:"minecraft:cauldron"},Time:1}
give @p bucket{CanPlaceOn:["#minecraft:cauldrons","minecraft:water_cauldron[level=3]"]}
give @p cauldron
setblock ~ ~ ~ structure_block[mode=save]
setblock ~ ~ ~ structure_block[mode=save]{mode:"LOAD"}
setblock ~ ~ ~ structure_block[mode=corner]
execute if block ~ ~ ~ structure_block run say structure
clone ~ ~ ~ ~1 ~ ~1 ~ ~5 ~ filtered #minecraft:cauldrons
particle block water_cauldron[level=3] ~ ~ ~
give @p bucket{CanDestroy:["minecraft:cauldron","#minecraft:cauldrons"],BlockEntityTag:{id:"minecraft:cauldron"}}
execute as @e[type=falling_block,nbt={BlockState:{Name:"minecraft:water_cauldron",Properties:{level:"2"}}}] run kill @s
