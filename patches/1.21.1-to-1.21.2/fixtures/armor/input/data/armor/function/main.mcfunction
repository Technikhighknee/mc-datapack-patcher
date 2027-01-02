# Armor kept its default attributes with an empty list, unlike weapons.
give @s minecraft:netherite_boots[attribute_modifiers={modifiers:[],show_in_tooltip:false}]
give @s turtle_helmet[minecraft:attribute_modifiers={modifiers:[]}]
give @s diamond_sword[attribute_modifiers={modifiers:[],show_in_tooltip:false}]
summon item_frame ~ ~ ~ {Item:{id:"minecraft:iron_horse_armor",count:1,components:{"minecraft:attribute_modifiers":{modifiers:[],show_in_tooltip:false}}}}
item modify entity @s armor.head {function:"minecraft:set_components",components:{"minecraft:attribute_modifiers":{modifiers:[]}}}
