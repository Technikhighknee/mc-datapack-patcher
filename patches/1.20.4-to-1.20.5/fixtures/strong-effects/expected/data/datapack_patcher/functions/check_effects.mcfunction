execute as @a[tag=datapack_patcher.jump_boost,predicate=!datapack_patcher:has_changed_effect] run function datapack_patcher:restore_jump_boost
execute as @a[tag=datapack_patcher.levitation,predicate=!datapack_patcher:has_changed_effect] run function datapack_patcher:restore_levitation
execute as @a[tag=datapack_patcher.haste,predicate=!datapack_patcher:has_changed_effect] run function datapack_patcher:restore_haste
