.PHONY: demo test build
demo:
	npm run build
	python3 -m http.server 8000 --bind 127.0.0.1 --directory site
test:
	npm test
build:
	npm run build
