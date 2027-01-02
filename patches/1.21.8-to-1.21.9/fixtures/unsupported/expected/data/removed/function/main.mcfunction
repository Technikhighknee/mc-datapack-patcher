function datapack_patcher:removed/main_1
execute store result score radius settings run function datapack_patcher:removed/main_1
say gamerule spawnChunkRadius 0
give @s white_shulker_box
give @s white_shulker_box[block_entity_data={id:"minecraft:shulker_box",Items:[]}]
data modify storage removed:main item set value {id:"minecraft:oak_sign",components:{}}
# gamerule spawnChunkRadius 5
