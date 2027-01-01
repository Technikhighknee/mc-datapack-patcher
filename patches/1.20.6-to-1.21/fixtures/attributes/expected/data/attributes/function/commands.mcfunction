attribute @s generic.max_health modifier add minecraft:00000001-0000-0000-0000-000000000001 4 add_value
execute as @a[scores={level=5..}] run attribute @s minecraft:generic.armor modifier add minecraft:0f5b6d1c-0000-4000-8000-0000000000ab 2.5 add_multiplied_base
attribute @s generic.max_health modifier remove minecraft:00000001-0000-0000-0000-000000000001
execute store result score @s hp run attribute @s generic.max_health modifier value get minecraft:00000001-0000-0000-0000-000000000001 10
attribute @s generic.max_health base set 40
give @s diamond_sword[attribute_modifiers={modifiers:[{id:"minecraft:00000000-0000-0000-0000-000000000007",type:"generic.attack_damage",amount:10.5d,operation:"add_value",slot:"mainhand"}]},custom_name='"Sharp Sword"'] 1
summon zombie ~ ~ ~ {CustomName:'"Boss"',attributes:[{id:"generic.max_health",base:100.0},{id:"generic.attack_damage",base:5,modifiers:[{id:"minecraft:00000000-0000-0000-0000-000000000009",amount:2.0,operation:"add_multiplied_base"}]}],HandItems:[{id:"minecraft:iron_sword",count:1,components:{"minecraft:attribute_modifiers":{modifiers:[{id:"minecraft:base_attack_damage",type:"generic.attack_damage",amount:20,operation:"add_value"}]}}},{}]}
say attribute @s generic.max_health modifier remove 1-0-0-0-1
execute if score run gate matches 1 run attribute @s minecraft:generic.max_health modifier add minecraft:00000001-0000-0000-0000-000000000001 4 add_value
