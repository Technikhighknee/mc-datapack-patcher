particle minecraft:flame ~ ~ ~ 0.1 0.1 0.1 0 10 force @a
particle dragon_breath
say particle dust 1 0 0 1
particle dust{color:[1.0,0.0,0.0],scale:1.0} ~ ~ ~ 0 0 0 0 1
execute at @a run particle minecraft:dust{color:[0.5,.25,1.0],scale:4.0} ~ ~1 ~
particle dust_color_transition{from_color:[1.0,0.0,0.0],scale:0.5,to_color:[0.0,1.0,0.5]} ~ ~ ~ 0 0 0 0 1 normal @s
particle block{block_state:{Name:"minecraft:redstone_lamp",Properties:{lit:"true"}}} ~ ~ ~ 1 1 1 0 20
particle falling_dust{block_state:"minecraft:sand"} ~ ~ ~
particle block_marker{block_state:"barrier"} ~ ~ ~
particle item{item:"minecraft:turtle_scute"} ~ ~ ~ 0 0 0 0.1 5
particle item{item:{id:"minecraft:stick",components:{"minecraft:custom_model_data":4}}} ~ ~ ~ 0 0 0 0.1 5
particle sculk_charge{roll:1.5} ~ ~ ~
particle shriek{delay:10} ~ ~ ~
particle vibration{destination:{type:"minecraft:block",pos:[10,64,-4]},arrival_in_ticks:20} ~ ~ ~
