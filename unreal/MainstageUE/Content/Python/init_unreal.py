"""Startet mit dem Editor: legt das Menue an und baut die Buehne beim ersten Oeffnen."""
import unreal

MAP = '/Game/Mainstage/Maps/L_Mainstage'


def _menu():
    menus = unreal.ToolMenus.get()
    main = menus.find_menu('LevelEditor.MainMenu')
    if not main:
        unreal.log_warning('Mainstage: Hauptmenue nicht gefunden')
        return
    sub = main.add_sub_menu(main.get_name(), 'Mainstage', 'Mainstage', 'Mainstage')
    for name, label, command in (
        ('build', 'Buehne neu bauen', 'mainstage_build.build()'),
        ('open', 'Show oeffnen', 'mainstage_build.open_show()'),
        ('preview', 'Film rendern: Vorschau (1080p)', 'mainstage_build.render(False)'),
        ('final', 'Film rendern: beste Qualitaet (4K)', 'mainstage_build.render(True)'),
    ):
        e = unreal.ToolMenuEntry(name=name, type=unreal.MultiBlockType.MENU_ENTRY)
        e.set_label(label)
        e.set_string_command(
            unreal.ToolMenuStringCommandType.PYTHON, '',
            'import importlib, mainstage_config, mainstage_build; '
            'importlib.reload(mainstage_config); importlib.reload(mainstage_build); ' + command)
        sub.add_menu_entry('show', e)
    menus.refresh_all_widgets()


_state = {'wait': 0, 'handle': None}


def _tick(_dt):
    if unreal.AssetRegistryHelpers.get_asset_registry().is_loading_assets():
        return
    _state['wait'] += 1
    if _state['wait'] < 60:
        return
    unreal.unregister_slate_post_tick_callback(_state['handle'])
    try:
        _menu()
    except Exception as err:
        unreal.log_error('Mainstage: Menue: %s' % err)
    if not unreal.EditorAssetLibrary.does_asset_exist(MAP):
        import mainstage_build
        mainstage_build.build()


_state['handle'] = unreal.register_slate_post_tick_callback(_tick)
