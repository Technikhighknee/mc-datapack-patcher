data modify block ~ ~ ~ BurnTime set value 100s
particle trail{color:[1.0,0.0,0.0],target:[0.0,0.0,0.0]} ~ ~ ~
data get entity @s SelectedItem.components."minecraft:custom_model_data"
clear @s #minecraft:trim_templates
execute if block ~ ~ ~ #minecraft:tall_flowers run say Flower
