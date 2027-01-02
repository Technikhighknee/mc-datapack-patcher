data remove storage datapack_patcher:projectile power
data modify storage datapack_patcher:projectile power set from entity @e[type=marker,limit=1] Pos
function datapack_patcher:projectile/apply_power
