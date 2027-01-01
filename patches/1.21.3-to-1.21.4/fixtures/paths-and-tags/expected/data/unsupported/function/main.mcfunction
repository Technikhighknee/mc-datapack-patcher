data modify block ~ ~ ~ lit_time_remaining set value 100s
particle trail{color:[1.0,0.0,0.0],target:[0.0,0.0,0.0],duration:30} ~ ~ ~
data get entity @s SelectedItem.components."minecraft:custom_model_data".floats[0]
clear @s #minecraft:trim_templates
execute if block ~ ~ ~ #minecraft:tall_flowers run say Flower
