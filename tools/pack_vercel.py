"""Alias historique : la publication utilise désormais tools/build_ascii_deploy.py.
Ce script régénère simplement la version ASCII prête à déployer."""
import runpy, pathlib
runpy.run_path(str(pathlib.Path(__file__).resolve().parent / 'build_ascii_deploy.py'), run_name='__main__')
