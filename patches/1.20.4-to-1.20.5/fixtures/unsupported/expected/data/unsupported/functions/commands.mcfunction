# Everything below needs a manual change, so the original stays where a wrong guess is possible
give @s stick{broken
function datapack_patcher:unsupported/commands_1
effect give @s speed 10 127
particle minecraft:gust_emitter_large ~ ~ ~
particle entity_effect{color:[1.0,1.0,1.0,1.0]} ~ ~ ~ 1 1 1 1 10
data get entity @s SelectedItem.tag.HideFlags
data get entity @s SelectedItem.tag.Enchantments[0].id
execute as @a[nbt={SelectedItem:{}},predicate=datapack_patcher:entity_12a5ed9c] run say a
execute as @a[nbt={Inventory:[{}]},predicate=datapack_patcher:entity_a783a134] run say a
data modify entity @e[type=arrow,limit=1] item.components."minecraft:potion_contents".potion set value "minecraft:poison"
data get block ~ ~ ~ patterns[0].pattern
data modify storage unsupported:main copy set from entity @s SelectedItem.components
$give @s stick[custom_data={a:1b}]
give @s iron_helmet[attribute_modifiers={modifiers:[{type:"minecraft:generic.armor",uuid:[I;1685352801,1634755955,1952542819,1751478626],name:"No armor",amount:0,operation:"add_value"}],show_in_tooltip:false}]
data modify entity @e[type=mule,limit=1] Items append value {Slot:3b,id:"stone",count:1}
