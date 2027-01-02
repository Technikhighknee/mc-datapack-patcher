# Nothing tells whether this is a written book, a book and quill, or custom data.
function datapack_patcher:item_paths/main_1
execute store result score #pages settings run function datapack_patcher:item_paths/main_2
execute if function datapack_patcher:item_paths/main_3 run say bundle
# Several components contain what was in `display`.
execute as @e[type=item,limit=1,nbt={Item:{components:{"minecraft:dyed_color":{rgb:5}}}}] run function datapack_patcher:item_paths/main_4
data modify entity @s Item.components merge value {"minecraft:custom_name":'{"text":"b"}'}
function datapack_patcher:item_paths/main_5
execute unless function datapack_patcher:item_paths/main_6 run say plain
execute if data storage item_paths:main item.components{"minecraft:custom_name":'"Gary"'} run say Gary
# Only explorer maps have a decoration with a known name.
execute store result score #x settings run data get entity @s SelectedItem.components."minecraft:map_decorations"."+".x
