gamerule spawnChunkRadius 0
execute store result score radius settings run gamerule spawnChunkRadius
say gamerule spawnChunkRadius 0
give @s white_shulker_box[block_entity_data={id:"minecraft:white_shulker_box",Items:[]}]
give @s white_shulker_box[block_entity_data={id:"minecraft:shulker_box",Items:[]}]
data modify storage removed:main item set value {id:"minecraft:oak_sign",components:{"minecraft:block_entity_data":{id:"oak_sign"}}}
gamerule spawnChunkRadius 5
