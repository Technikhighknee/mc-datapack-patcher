scoreboard objectives add r dummy
execute store result score armor_any.e1 r if entity @e[tag=e1,nbt={ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_any.e2 r if entity @e[tag=e2,nbt={ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_any.e3 r if entity @e[tag=e3,nbt={ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_any.e4 r if entity @e[tag=e4,nbt={ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_any.e5 r if entity @e[tag=e5,nbt={ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_any.e6 r if entity @e[tag=e6,nbt={ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_any.e7 r if entity @e[tag=e7,nbt={ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_any.e8 r if entity @e[tag=e8,nbt={ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_any.e9 r if entity @e[tag=e9,nbt={ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_none.e1 r if entity @e[tag=e1,nbt=!{ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_none.e2 r if entity @e[tag=e2,nbt=!{ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_none.e3 r if entity @e[tag=e3,nbt=!{ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_none.e4 r if entity @e[tag=e4,nbt=!{ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_none.e5 r if entity @e[tag=e5,nbt=!{ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_none.e6 r if entity @e[tag=e6,nbt=!{ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_none.e7 r if entity @e[tag=e7,nbt=!{ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_none.e8 r if entity @e[tag=e8,nbt=!{ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score armor_none.e9 r if entity @e[tag=e9,nbt=!{ArmorItems:[{components:{"minecraft:custom_data":{g:3}}}]}]
execute store result score hand_bow.e1 r if entity @e[tag=e1,nbt={HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_bow.e2 r if entity @e[tag=e2,nbt={HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_bow.e3 r if entity @e[tag=e3,nbt={HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_bow.e4 r if entity @e[tag=e4,nbt={HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_bow.e5 r if entity @e[tag=e5,nbt={HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_bow.e6 r if entity @e[tag=e6,nbt={HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_bow.e7 r if entity @e[tag=e7,nbt={HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_bow.e8 r if entity @e[tag=e8,nbt={HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_bow.e9 r if entity @e[tag=e9,nbt={HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_not_bow.e1 r if entity @e[tag=e1,nbt=!{HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_not_bow.e2 r if entity @e[tag=e2,nbt=!{HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_not_bow.e3 r if entity @e[tag=e3,nbt=!{HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_not_bow.e4 r if entity @e[tag=e4,nbt=!{HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_not_bow.e5 r if entity @e[tag=e5,nbt=!{HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_not_bow.e6 r if entity @e[tag=e6,nbt=!{HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_not_bow.e7 r if entity @e[tag=e7,nbt=!{HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_not_bow.e8 r if entity @e[tag=e8,nbt=!{HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_not_bow.e9 r if entity @e[tag=e9,nbt=!{HandItems:[{id:"minecraft:bow"}]}]
execute store result score hand_both.e1 r if entity @e[tag=e1,nbt={HandItems:[{id:"minecraft:bow"},{id:"minecraft:stick"}]}]
execute store result score hand_both.e2 r if entity @e[tag=e2,nbt={HandItems:[{id:"minecraft:bow"},{id:"minecraft:stick"}]}]
execute store result score hand_both.e3 r if entity @e[tag=e3,nbt={HandItems:[{id:"minecraft:bow"},{id:"minecraft:stick"}]}]
execute store result score hand_both.e4 r if entity @e[tag=e4,nbt={HandItems:[{id:"minecraft:bow"},{id:"minecraft:stick"}]}]
execute store result score hand_both.e5 r if entity @e[tag=e5,nbt={HandItems:[{id:"minecraft:bow"},{id:"minecraft:stick"}]}]
execute store result score hand_both.e6 r if entity @e[tag=e6,nbt={HandItems:[{id:"minecraft:bow"},{id:"minecraft:stick"}]}]
execute store result score hand_both.e7 r if entity @e[tag=e7,nbt={HandItems:[{id:"minecraft:bow"},{id:"minecraft:stick"}]}]
execute store result score hand_both.e8 r if entity @e[tag=e8,nbt={HandItems:[{id:"minecraft:bow"},{id:"minecraft:stick"}]}]
execute store result score hand_both.e9 r if entity @e[tag=e9,nbt={HandItems:[{id:"minecraft:bow"},{id:"minecraft:stick"}]}]
execute store result score hand_one.e1 r if entity @e[tag=e1,nbt={HandItems:[{},{id:"minecraft:stick"}]}]
execute store result score hand_one.e2 r if entity @e[tag=e2,nbt={HandItems:[{},{id:"minecraft:stick"}]}]
execute store result score hand_one.e3 r if entity @e[tag=e3,nbt={HandItems:[{},{id:"minecraft:stick"}]}]
execute store result score hand_one.e4 r if entity @e[tag=e4,nbt={HandItems:[{},{id:"minecraft:stick"}]}]
execute store result score hand_one.e5 r if entity @e[tag=e5,nbt={HandItems:[{},{id:"minecraft:stick"}]}]
execute store result score hand_one.e6 r if entity @e[tag=e6,nbt={HandItems:[{},{id:"minecraft:stick"}]}]
execute store result score hand_one.e7 r if entity @e[tag=e7,nbt={HandItems:[{},{id:"minecraft:stick"}]}]
execute store result score hand_one.e8 r if entity @e[tag=e8,nbt={HandItems:[{},{id:"minecraft:stick"}]}]
execute store result score hand_one.e9 r if entity @e[tag=e9,nbt={HandItems:[{},{id:"minecraft:stick"}]}]
execute store result score saddle0.e1 r if entity @e[tag=e1,nbt={Saddle:0b}]
execute store result score saddle0.e2 r if entity @e[tag=e2,nbt={Saddle:0b}]
execute store result score saddle0.e3 r if entity @e[tag=e3,nbt={Saddle:0b}]
execute store result score saddle0.e4 r if entity @e[tag=e4,nbt={Saddle:0b}]
execute store result score saddle0.e5 r if entity @e[tag=e5,nbt={Saddle:0b}]
execute store result score saddle0.e6 r if entity @e[tag=e6,nbt={Saddle:0b}]
execute store result score saddle0.e7 r if entity @e[tag=e7,nbt={Saddle:0b}]
execute store result score saddle0.e8 r if entity @e[tag=e8,nbt={Saddle:0b}]
execute store result score saddle0.e9 r if entity @e[tag=e9,nbt={Saddle:0b}]
execute store result score saddle_not0.e1 r if entity @e[tag=e1,nbt=!{Saddle:0b}]
execute store result score saddle_not0.e2 r if entity @e[tag=e2,nbt=!{Saddle:0b}]
execute store result score saddle_not0.e3 r if entity @e[tag=e3,nbt=!{Saddle:0b}]
execute store result score saddle_not0.e4 r if entity @e[tag=e4,nbt=!{Saddle:0b}]
execute store result score saddle_not0.e5 r if entity @e[tag=e5,nbt=!{Saddle:0b}]
execute store result score saddle_not0.e6 r if entity @e[tag=e6,nbt=!{Saddle:0b}]
execute store result score saddle_not0.e7 r if entity @e[tag=e7,nbt=!{Saddle:0b}]
execute store result score saddle_not0.e8 r if entity @e[tag=e8,nbt=!{Saddle:0b}]
execute store result score saddle_not0.e9 r if entity @e[tag=e9,nbt=!{Saddle:0b}]
execute store result score saddle1.e1 r if entity @e[tag=e1,nbt={Saddle:1b}]
execute store result score saddle1.e2 r if entity @e[tag=e2,nbt={Saddle:1b}]
execute store result score saddle1.e3 r if entity @e[tag=e3,nbt={Saddle:1b}]
execute store result score saddle1.e4 r if entity @e[tag=e4,nbt={Saddle:1b}]
execute store result score saddle1.e5 r if entity @e[tag=e5,nbt={Saddle:1b}]
execute store result score saddle1.e6 r if entity @e[tag=e6,nbt={Saddle:1b}]
execute store result score saddle1.e7 r if entity @e[tag=e7,nbt={Saddle:1b}]
execute store result score saddle1.e8 r if entity @e[tag=e8,nbt={Saddle:1b}]
execute store result score saddle1.e9 r if entity @e[tag=e9,nbt={Saddle:1b}]
execute store result score mix.e1 r if entity @e[tag=e1,nbt=!{HandItems:[{id:"minecraft:bow"}],Silent:1b}]
execute store result score mix.e2 r if entity @e[tag=e2,nbt=!{HandItems:[{id:"minecraft:bow"}],Silent:1b}]
execute store result score mix.e3 r if entity @e[tag=e3,nbt=!{HandItems:[{id:"minecraft:bow"}],Silent:1b}]
execute store result score mix.e4 r if entity @e[tag=e4,nbt=!{HandItems:[{id:"minecraft:bow"}],Silent:1b}]
execute store result score mix.e5 r if entity @e[tag=e5,nbt=!{HandItems:[{id:"minecraft:bow"}],Silent:1b}]
execute store result score mix.e6 r if entity @e[tag=e6,nbt=!{HandItems:[{id:"minecraft:bow"}],Silent:1b}]
execute store result score mix.e7 r if entity @e[tag=e7,nbt=!{HandItems:[{id:"minecraft:bow"}],Silent:1b}]
execute store result score mix.e8 r if entity @e[tag=e8,nbt=!{HandItems:[{id:"minecraft:bow"}],Silent:1b}]
execute store result score mix.e9 r if entity @e[tag=e9,nbt=!{HandItems:[{id:"minecraft:bow"}],Silent:1b}]
data modify storage behavior:result armor_any set value []
execute if score armor_any.e1 r matches 1 run data modify storage behavior:result armor_any append value "e1"
execute if score armor_any.e2 r matches 1 run data modify storage behavior:result armor_any append value "e2"
execute if score armor_any.e3 r matches 1 run data modify storage behavior:result armor_any append value "e3"
execute if score armor_any.e4 r matches 1 run data modify storage behavior:result armor_any append value "e4"
execute if score armor_any.e5 r matches 1 run data modify storage behavior:result armor_any append value "e5"
execute if score armor_any.e6 r matches 1 run data modify storage behavior:result armor_any append value "e6"
execute if score armor_any.e7 r matches 1 run data modify storage behavior:result armor_any append value "e7"
execute if score armor_any.e8 r matches 1 run data modify storage behavior:result armor_any append value "e8"
execute if score armor_any.e9 r matches 1 run data modify storage behavior:result armor_any append value "e9"
data modify storage behavior:result armor_none set value []
execute if score armor_none.e1 r matches 1 run data modify storage behavior:result armor_none append value "e1"
execute if score armor_none.e2 r matches 1 run data modify storage behavior:result armor_none append value "e2"
execute if score armor_none.e3 r matches 1 run data modify storage behavior:result armor_none append value "e3"
execute if score armor_none.e4 r matches 1 run data modify storage behavior:result armor_none append value "e4"
execute if score armor_none.e5 r matches 1 run data modify storage behavior:result armor_none append value "e5"
execute if score armor_none.e6 r matches 1 run data modify storage behavior:result armor_none append value "e6"
execute if score armor_none.e7 r matches 1 run data modify storage behavior:result armor_none append value "e7"
execute if score armor_none.e8 r matches 1 run data modify storage behavior:result armor_none append value "e8"
execute if score armor_none.e9 r matches 1 run data modify storage behavior:result armor_none append value "e9"
data modify storage behavior:result hand_bow set value []
execute if score hand_bow.e1 r matches 1 run data modify storage behavior:result hand_bow append value "e1"
execute if score hand_bow.e2 r matches 1 run data modify storage behavior:result hand_bow append value "e2"
execute if score hand_bow.e3 r matches 1 run data modify storage behavior:result hand_bow append value "e3"
execute if score hand_bow.e4 r matches 1 run data modify storage behavior:result hand_bow append value "e4"
execute if score hand_bow.e5 r matches 1 run data modify storage behavior:result hand_bow append value "e5"
execute if score hand_bow.e6 r matches 1 run data modify storage behavior:result hand_bow append value "e6"
execute if score hand_bow.e7 r matches 1 run data modify storage behavior:result hand_bow append value "e7"
execute if score hand_bow.e8 r matches 1 run data modify storage behavior:result hand_bow append value "e8"
execute if score hand_bow.e9 r matches 1 run data modify storage behavior:result hand_bow append value "e9"
data modify storage behavior:result hand_not_bow set value []
execute if score hand_not_bow.e1 r matches 1 run data modify storage behavior:result hand_not_bow append value "e1"
execute if score hand_not_bow.e2 r matches 1 run data modify storage behavior:result hand_not_bow append value "e2"
execute if score hand_not_bow.e3 r matches 1 run data modify storage behavior:result hand_not_bow append value "e3"
execute if score hand_not_bow.e4 r matches 1 run data modify storage behavior:result hand_not_bow append value "e4"
execute if score hand_not_bow.e5 r matches 1 run data modify storage behavior:result hand_not_bow append value "e5"
execute if score hand_not_bow.e6 r matches 1 run data modify storage behavior:result hand_not_bow append value "e6"
execute if score hand_not_bow.e7 r matches 1 run data modify storage behavior:result hand_not_bow append value "e7"
execute if score hand_not_bow.e8 r matches 1 run data modify storage behavior:result hand_not_bow append value "e8"
execute if score hand_not_bow.e9 r matches 1 run data modify storage behavior:result hand_not_bow append value "e9"
data modify storage behavior:result hand_both set value []
execute if score hand_both.e1 r matches 1 run data modify storage behavior:result hand_both append value "e1"
execute if score hand_both.e2 r matches 1 run data modify storage behavior:result hand_both append value "e2"
execute if score hand_both.e3 r matches 1 run data modify storage behavior:result hand_both append value "e3"
execute if score hand_both.e4 r matches 1 run data modify storage behavior:result hand_both append value "e4"
execute if score hand_both.e5 r matches 1 run data modify storage behavior:result hand_both append value "e5"
execute if score hand_both.e6 r matches 1 run data modify storage behavior:result hand_both append value "e6"
execute if score hand_both.e7 r matches 1 run data modify storage behavior:result hand_both append value "e7"
execute if score hand_both.e8 r matches 1 run data modify storage behavior:result hand_both append value "e8"
execute if score hand_both.e9 r matches 1 run data modify storage behavior:result hand_both append value "e9"
data modify storage behavior:result hand_one set value []
execute if score hand_one.e1 r matches 1 run data modify storage behavior:result hand_one append value "e1"
execute if score hand_one.e2 r matches 1 run data modify storage behavior:result hand_one append value "e2"
execute if score hand_one.e3 r matches 1 run data modify storage behavior:result hand_one append value "e3"
execute if score hand_one.e4 r matches 1 run data modify storage behavior:result hand_one append value "e4"
execute if score hand_one.e5 r matches 1 run data modify storage behavior:result hand_one append value "e5"
execute if score hand_one.e6 r matches 1 run data modify storage behavior:result hand_one append value "e6"
execute if score hand_one.e7 r matches 1 run data modify storage behavior:result hand_one append value "e7"
execute if score hand_one.e8 r matches 1 run data modify storage behavior:result hand_one append value "e8"
execute if score hand_one.e9 r matches 1 run data modify storage behavior:result hand_one append value "e9"
data modify storage behavior:result saddle0 set value []
execute if score saddle0.e1 r matches 1 run data modify storage behavior:result saddle0 append value "e1"
execute if score saddle0.e2 r matches 1 run data modify storage behavior:result saddle0 append value "e2"
execute if score saddle0.e3 r matches 1 run data modify storage behavior:result saddle0 append value "e3"
execute if score saddle0.e4 r matches 1 run data modify storage behavior:result saddle0 append value "e4"
execute if score saddle0.e5 r matches 1 run data modify storage behavior:result saddle0 append value "e5"
execute if score saddle0.e6 r matches 1 run data modify storage behavior:result saddle0 append value "e6"
execute if score saddle0.e7 r matches 1 run data modify storage behavior:result saddle0 append value "e7"
execute if score saddle0.e8 r matches 1 run data modify storage behavior:result saddle0 append value "e8"
execute if score saddle0.e9 r matches 1 run data modify storage behavior:result saddle0 append value "e9"
data modify storage behavior:result saddle_not0 set value []
execute if score saddle_not0.e1 r matches 1 run data modify storage behavior:result saddle_not0 append value "e1"
execute if score saddle_not0.e2 r matches 1 run data modify storage behavior:result saddle_not0 append value "e2"
execute if score saddle_not0.e3 r matches 1 run data modify storage behavior:result saddle_not0 append value "e3"
execute if score saddle_not0.e4 r matches 1 run data modify storage behavior:result saddle_not0 append value "e4"
execute if score saddle_not0.e5 r matches 1 run data modify storage behavior:result saddle_not0 append value "e5"
execute if score saddle_not0.e6 r matches 1 run data modify storage behavior:result saddle_not0 append value "e6"
execute if score saddle_not0.e7 r matches 1 run data modify storage behavior:result saddle_not0 append value "e7"
execute if score saddle_not0.e8 r matches 1 run data modify storage behavior:result saddle_not0 append value "e8"
execute if score saddle_not0.e9 r matches 1 run data modify storage behavior:result saddle_not0 append value "e9"
data modify storage behavior:result saddle1 set value []
execute if score saddle1.e1 r matches 1 run data modify storage behavior:result saddle1 append value "e1"
execute if score saddle1.e2 r matches 1 run data modify storage behavior:result saddle1 append value "e2"
execute if score saddle1.e3 r matches 1 run data modify storage behavior:result saddle1 append value "e3"
execute if score saddle1.e4 r matches 1 run data modify storage behavior:result saddle1 append value "e4"
execute if score saddle1.e5 r matches 1 run data modify storage behavior:result saddle1 append value "e5"
execute if score saddle1.e6 r matches 1 run data modify storage behavior:result saddle1 append value "e6"
execute if score saddle1.e7 r matches 1 run data modify storage behavior:result saddle1 append value "e7"
execute if score saddle1.e8 r matches 1 run data modify storage behavior:result saddle1 append value "e8"
execute if score saddle1.e9 r matches 1 run data modify storage behavior:result saddle1 append value "e9"
data modify storage behavior:result mix set value []
execute if score mix.e1 r matches 1 run data modify storage behavior:result mix append value "e1"
execute if score mix.e2 r matches 1 run data modify storage behavior:result mix append value "e2"
execute if score mix.e3 r matches 1 run data modify storage behavior:result mix append value "e3"
execute if score mix.e4 r matches 1 run data modify storage behavior:result mix append value "e4"
execute if score mix.e5 r matches 1 run data modify storage behavior:result mix append value "e5"
execute if score mix.e6 r matches 1 run data modify storage behavior:result mix append value "e6"
execute if score mix.e7 r matches 1 run data modify storage behavior:result mix append value "e7"
execute if score mix.e8 r matches 1 run data modify storage behavior:result mix append value "e8"
execute if score mix.e9 r matches 1 run data modify storage behavior:result mix append value "e9"
