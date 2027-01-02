scoreboard objectives add r dummy
function behavior:set_dofiretick {v:"true"}
execute store result score x0 r run gamerule doFireTick
execute store result storage behavior:result doFireTick_true int 1 run scoreboard players get x0 r
function behavior:set_dofiretick {v:"false"}
execute store result score x1 r run gamerule doFireTick
execute store result storage behavior:result doFireTick_false int 1 run scoreboard players get x1 r
function behavior:set_disableraids {v:"true"}
execute store result score x2 r run gamerule disableRaids
execute store result storage behavior:result disableRaids_true int 1 run scoreboard players get x2 r
function behavior:set_disableraids {v:"false"}
execute store result score x3 r run gamerule disableRaids
execute store result storage behavior:result disableRaids_false int 1 run scoreboard players get x3 r
function behavior:set_disableelytramovementcheck {v:"true"}
execute store result score x4 r run gamerule disableElytraMovementCheck
execute store result storage behavior:result disableElytraMovementCheck_true int 1 run scoreboard players get x4 r
function behavior:set_disableelytramovementcheck {v:"false"}
execute store result score x5 r run gamerule disableElytraMovementCheck
execute store result storage behavior:result disableElytraMovementCheck_false int 1 run scoreboard players get x5 r
