attribute @s generic.max_health base set 40
execute as @a run attribute @s minecraft:player.block_interaction_range modifier add example:reach 2 add_value
summon zombie ~ ~ ~ {attributes:[{id:"minecraft:generic.scale",base:2.0},{id:"zombie.spawn_reinforcements",base:0}]}
give @s stick[attribute_modifiers={modifiers:[{type:"generic.attack_speed",id:"example:fast",amount:1.0,operation:"add_value"}]}]
scoreboard players set generic.armor values 1
data modify storage attributes:main name set value "generic.armor"
