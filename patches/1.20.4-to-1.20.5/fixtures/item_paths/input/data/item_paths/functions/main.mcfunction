# Nothing tells whether this is a written book, a book and quill, or custom data.
data modify storage item_paths:main name set from entity @s SelectedItem.tag.pages[0]
execute store result score #pages settings run data get entity @s SelectedItem.tag.pages
execute if data entity @s SelectedItem.tag.Items run say bundle
# Several components contain what was in `display`.
data modify entity @e[type=item,limit=1,nbt={Item:{tag:{display:{color:5}}}}] Item.tag.display set value {Name:'{"text":"a"}',color:5}
data modify entity @s Item.tag.display merge value {Name:'{"text":"b"}'}
data remove storage item_paths:main item.tag.display
execute unless data entity @s Item.tag.display run say plain
execute if data storage item_paths:main item.tag.display{Name:'{"text":"Gary"}'} run say Gary
# Only explorer maps have a decoration with a known name.
execute store result score #x settings run data get entity @s SelectedItem.tag.Decorations[0].x
