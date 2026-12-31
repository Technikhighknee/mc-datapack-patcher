summon block_display ~ ~ ~ {block_state:{Name:"minecraft:oak_log",Properties:{axis:"x"}}}
summon falling_block ~ ~ ~ {BlockState:{Name:"sand"},Tags:["Name"]}
execute if entity @e[type=enderman,nbt={carriedBlockState:{Name:"minecraft:grass_block"}}] run say Name
data modify entity @s block_state.Name set value "minecraft:stone"
data modify entity @s block_state.Properties.axis set from storage states:data BlockState.Properties.axis
data modify storage states:data player set value {Name:"Steve",Properties:{a:1}}
data get storage states:data player.Name
particle block{block_state:{Name:"minecraft:redstone_lamp",Properties:{lit:"true"}}} ~ ~ ~
particle block{block_state:"minecraft:stone"} ~ ~ ~
$summon block_display ~ ~ ~ {block_state:{Name:"$(block)"}}
say BlockState.Name
