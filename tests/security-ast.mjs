import ts from 'typescript'
const htmlSinks=new Set(['innerHTML','outerHTML'])
const callSinks=new Set(['eval','Function','write','writeln','insertAdjacentHTML','fetch','XMLHttpRequest','WebSocket','sendBeacon'])
function name(n){
 if(ts.isIdentifier(n))return n.text
 if(ts.isPropertyAccessExpression(n))return n.name.text
 if(ts.isElementAccessExpression(n)&&n.argumentExpression&&ts.isStringLiteralLike(n.argumentExpression))return n.argumentExpression.text
}
export function inspectSyntax(source,path='source.ts'){
 const ast=ts.createSourceFile(path,source,ts.ScriptTarget.Latest,true)
 const hits=[];const add=(node,sink)=>hits.push({sink,line:ast.getLineAndCharacterOfPosition(node.getStart(ast)).line+1})
 function visit(node){
  if(ts.isBinaryExpression(node)&&node.operatorToken.kind>=ts.SyntaxKind.FirstAssignment&&node.operatorToken.kind<=ts.SyntaxKind.LastAssignment){const sink=name(node.left);if(htmlSinks.has(sink))add(node,sink)}
  if(ts.isCallExpression(node)||ts.isNewExpression(node)){const sink=name(node.expression);if(callSinks.has(sink)){
   if(sink==='write'||sink==='writeln'){const receiver=node.expression.expression;if(receiver&&name(receiver)==='document')add(node,sink)}else add(node,sink)
  }}
  ts.forEachChild(node,visit)
 }
 visit(ast);return hits
}
