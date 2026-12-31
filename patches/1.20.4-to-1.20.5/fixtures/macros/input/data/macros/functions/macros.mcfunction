$say $(Count) give stick{Damage:1}
$give @s stick $(count)
$data get storage $(name) $(path)
$give @s stick{CustomModelData:$(model),owner:"$(name)"} $(count)
$give @s $(color)_wool{team:$(team)}
$summon item ~ ~ ~ {Item:{id:"minecraft:$(item)",Count:$(count)b,tag:{Damage:$(damage)}}}
$execute if data entity @s SelectedItem.tag.$(key) run say $(key)
$particle dust $(red) $(green) $(blue) 1 ~ ~ ~
$clear @s stick{id:$(id)} 1
$execute as @a[nbt={SelectedItem:{tag:{key:$(id)}}}] run say $(id)
