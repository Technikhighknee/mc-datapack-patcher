data modify storage behavior:result c0 set value []
execute if entity @e[tag=e1,nbt={ShotFromCrossbow:0b}] run data modify storage behavior:result c0 append value "e1"
execute if entity @e[tag=e2,nbt={ShotFromCrossbow:0b}] run data modify storage behavior:result c0 append value "e2"
execute if entity @e[tag=e3,nbt={ShotFromCrossbow:0b}] run data modify storage behavior:result c0 append value "e3"
execute if entity @e[tag=e4,nbt={ShotFromCrossbow:0b}] run data modify storage behavior:result c0 append value "e4"
execute if entity @e[tag=e5,nbt={ShotFromCrossbow:0b}] run data modify storage behavior:result c0 append value "e5"
data modify storage behavior:result nc0 set value []
execute if entity @e[tag=e1,nbt=!{ShotFromCrossbow:0b}] run data modify storage behavior:result nc0 append value "e1"
execute if entity @e[tag=e2,nbt=!{ShotFromCrossbow:0b}] run data modify storage behavior:result nc0 append value "e2"
execute if entity @e[tag=e3,nbt=!{ShotFromCrossbow:0b}] run data modify storage behavior:result nc0 append value "e3"
execute if entity @e[tag=e4,nbt=!{ShotFromCrossbow:0b}] run data modify storage behavior:result nc0 append value "e4"
execute if entity @e[tag=e5,nbt=!{ShotFromCrossbow:0b}] run data modify storage behavior:result nc0 append value "e5"
data modify storage behavior:result c1 set value []
execute if entity @e[tag=e1,nbt={ShotFromCrossbow:1b}] run data modify storage behavior:result c1 append value "e1"
execute if entity @e[tag=e2,nbt={ShotFromCrossbow:1b}] run data modify storage behavior:result c1 append value "e2"
execute if entity @e[tag=e3,nbt={ShotFromCrossbow:1b}] run data modify storage behavior:result c1 append value "e3"
execute if entity @e[tag=e4,nbt={ShotFromCrossbow:1b}] run data modify storage behavior:result c1 append value "e4"
execute if entity @e[tag=e5,nbt={ShotFromCrossbow:1b}] run data modify storage behavior:result c1 append value "e5"
data modify storage behavior:result m set value []
execute if entity @e[tag=e1,nbt=!{ShotFromCrossbow:0b,Silent:1b}] run data modify storage behavior:result m append value "e1"
execute if entity @e[tag=e2,nbt=!{ShotFromCrossbow:0b,Silent:1b}] run data modify storage behavior:result m append value "e2"
execute if entity @e[tag=e3,nbt=!{ShotFromCrossbow:0b,Silent:1b}] run data modify storage behavior:result m append value "e3"
execute if entity @e[tag=e4,nbt=!{ShotFromCrossbow:0b,Silent:1b}] run data modify storage behavior:result m append value "e4"
execute if entity @e[tag=e5,nbt=!{ShotFromCrossbow:0b,Silent:1b}] run data modify storage behavior:result m append value "e5"
