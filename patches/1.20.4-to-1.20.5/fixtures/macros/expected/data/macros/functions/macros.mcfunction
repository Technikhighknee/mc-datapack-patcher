$say $(Count) give stick{Damage:1}
$give @s stick $(count)
$data get storage $(name) $(path)
$give @s stick[custom_model_data=$(model),custom_data={owner:"$(name)"}] $(count)
$give @s $(color)_wool[custom_data={team:$(team)}]
$summon item ~ ~ ~ {Item:{id:"minecraft:$(item)",count:$(count),components:{"minecraft:damage":$(damage)}}}
$execute if data entity @s SelectedItem.components."minecraft:custom_data".$(key) run say $(key)
$particle dust{color:[$(red)d,$(green)d,$(blue)d],scale:1.0} ~ ~ ~
$clear @s stick[custom_data~{id:$(id)}] 1
$execute as @a[nbt={SelectedItem:{components:{"minecraft:custom_data":{key:$(id)}}}}] run say $(id)
