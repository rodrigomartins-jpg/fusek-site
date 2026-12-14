// Garantias da página publicada: canonical, WhatsApp sem dados da simulação, sem pedido externo.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..', '..');
const html = fs.readFileSync(path.join(raiz, 'calculadora-reforma/index.html'), 'utf8');
const redirects = fs.readFileSync(path.join(raiz, '_redirects'), 'utf8');
const CTA = 'https://wa.me/5511918985095?text=Ol%C3%A1%2C%20fiz%20uma%20simula%C3%A7%C3%A3o%20na%20calculadora%20da%20Reforma%20Tribut%C3%A1ria%20da%20Fu%C5%A1ek%20e%20gostaria%20de%20falar%20com%20um%20especialista.';

test('canonical da calculadora', () => {
  assert.match(html, /<link rel="canonical" href="https:\/\/fusek\.com\.br\/calculadora-reforma\/">/);
});

test('redirect de /calculadora-reforma/index.html para a URL canônica', () => {
  assert.match(redirects, /\/calculadora-reforma\/index\.html\s+\/calculadora-reforma\/\s+301!/);
});

test('um único WhatsApp, mensagem genérica, sem dado da simulação', () => {
  const links = html.match(/https:\/\/wa\.me\/[^"'\s]+/g) || [];
  assert.deepStrictEqual(links, [CTA]);
  const decoded = decodeURIComponent(CTA.split('text=')[1]);
  assert.match(decoded, /falar com um especialista/);
  assert.doesNotMatch(decoded, /R\$|faturamento|margem|%|100/);
});

test('a página não pede fonte, script ou imagem fora do próprio arquivo', () => {
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|cdn\.|unpkg|jsdelivr/i);
  assert.doesNotMatch(html, /<script[^>]+src=/i);
  assert.doesNotMatch(html, /<img[^>]+src=["']https?:/i);
  assert.doesNotMatch(html, /fetch\s*\(|XMLHttpRequest|navigator\.sendBeacon/);
});

test('a Fušek não é ofertada como contabilidade nesta página', () => {
  assert.doesNotMatch(html, /serviços contábeis/i);
  assert.doesNotMatch(html, /contabilidade/i);
});

test('operação mista pede os dois percentuais e não calcula no vazio', () => {
  assert.match(html, /id="pServ"/);
  assert.match(html, /id="pServC"/);
  assert.match(html, /A estimativa é sua/);
  assert.match(html, /MISTA_SPLIT/);
  assert.doesNotMatch(html, /pServ == null \? 0\.5/);
  assert.doesNotMatch(html, /cg: g/);
});

test('campo em branco não recebe padrão; a referência é uma escolha explícita', () => {
  assert.match(html, /Usar valores de referência neste cenário/);
  assert.match(html, /Informe o valor ou use os valores de referência\./);
  assert.match(html, /Informe os prazos para estimar o efeito no caixa/);
  assert.match(html, /Prazos de 30 dias, valores de referência\./);
  assert.doesNotMatch(html, /a == null \? 0\.18/);
  assert.doesNotMatch(html, /iss == null \? 0\.05/);
  assert.doesNotMatch(html, /PMR == null \? 30/);
  assert.doesNotMatch(html, /<option value="50" selected>/);
});

test('dado alterado esconde o resultado até um novo cálculo', () => {
  assert.match(html, /Dados alterados\. Calcule novamente\./);
  assert.match(html, /marcarDesatualizado/);
});

test('nota única no resultado e escopo da comparação com a Receita', () => {
  assert.match(html, /Estimativa pela LC 214\/2025 e pela Resolução do Senado nº 61\/2026/);
  assert.match(html, /conferiu o IBS e a CBS de cada operação e as bases de cálculo/);
  assert.match(html, /Não inclui o preço, a margem nem o diagnóstico de caixa/);
  assert.match(html, /2033, só ordem de grandeza/);
});

test('saldo credor, monofásico e prazo do Simples híbrido estão no texto da página', () => {
  assert.match(html, /Neste cenário o crédito supera o débito\. O saldo fica acumulado e não volta no mês\./);
  assert.match(html, /Cenário ainda não coberto/);
  assert.match(html, /30\/10\/2026/);
  assert.match(html, /março de 2027, com efeito em julho de 2027/);
  assert.match(html, /despesa operacional implícita fica negativa/);
  assert.match(html, /sem repetir o que já entrou em compras/);
  assert.doesNotMatch(html, /aluguel, software/);
});

test('logotipo oficial embutido, sem arquivo de marca inventado', () => {
  assert.match(html, /aria-label="Fušek"/);
  assert.match(html, /fill="#394048"/);
  assert.match(html, /fill="#EDD338"/);
});
