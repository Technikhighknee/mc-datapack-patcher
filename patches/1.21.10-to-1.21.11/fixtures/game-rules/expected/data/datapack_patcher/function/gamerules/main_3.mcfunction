# Does what `gamerule disableRaids` did until 1.21.10.
$data modify storage datapack_patcher:game_rules value set value $(raids)
execute if data storage datapack_patcher:game_rules {value:true} run return run gamerule raids false
execute if data storage datapack_patcher:game_rules {value:false} run return run gamerule raids true
