# An exact type decides the result. Tags in front of it become predicates.
kill @e[type=zombie,predicate=datapack_patcher:has_type_cd9f5474]
execute as @e[type=pillager,limit=1,predicate=datapack_patcher:has_type_cd9f5474,predicate=datapack_patcher:has_type_3d4e0e7d] run say hi
tellraw @a {"selector":"@e[type=zombie,predicate=datapack_patcher:has_type_cd9f5474]"}
# An exact team decides the result.
kill @e[team=blue]
# These remain valid.
kill @e[type=#minecraft:undead,type=!zombie]
kill @e[team=!red,team=!blue]
# This never finds anything.
kill @e[team=red,tag=,tag=datapack_patcher.nothing]
