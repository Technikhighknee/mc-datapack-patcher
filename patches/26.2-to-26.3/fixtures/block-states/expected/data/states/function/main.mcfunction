summon block_display ~ ~ ~ {block_state:{id:"minecraft:oak_log",properties:{axis:"x"}}}
summon falling_block ~ ~ ~ {BlockState:{id:"sand"},Tags:["Name"]}
execute if entity @e[type=enderman,nbt={carriedBlockState:{id:"minecraft:grass_block"}}] run say Name
data modify entity @s block_state.id set value "minecraft:stone"
data modify entity @s block_state.properties.axis set from storage states:data BlockState.Properties.axis
data modify storage states:data player set value {Name:"Steve",Properties:{a:1}}
data get storage states:data player.Name
particle block{block_state:{id:"minecraft:redstone_lamp",properties:{lit:"true"}}} ~ ~ ~
particle block{block_state:"minecraft:stone"} ~ ~ ~
$summon block_display ~ ~ ~ {block_state:{id:"$(block)"}}
say BlockState.Name
