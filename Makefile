.PHONY: demo report test
demo:
	python -m http.server 8000 --bind 127.0.0.1 --directory demo
report:
	PYTHONPATH=src python scripts/build_report.py
test:
	PYTHONPATH=src:scripts python -m unittest discover -s tests -v
	node --check demo/app.mjs
