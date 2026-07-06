import json
import os
from flask import Flask, request, jsonify, render_template

from ga import resolver

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(BASE_DIR, "data.json")


def carregar_exemplo():
    with open(DATA_PATH, encoding="utf-8") as f:
        return json.load(f)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/dados")
def dados_exemplo():
    return jsonify(carregar_exemplo())


@app.route("/resolver", methods=["POST"])
def resolver_endpoint():
    dados = request.get_json(silent=True)
    if not dados:
        dados = carregar_exemplo()

    grade, resumo, historico = resolver(dados)
    return jsonify({"grade": grade, "resumo": resumo, "historico": historico})


if __name__ == "__main__":
    app.run(debug=True, port=5000)
