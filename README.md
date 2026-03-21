# CORT-web-service
start service:
```
npm run dev
```

## To check lines of code
```
find . -name "*.jsx" -o -name "*.js" -o -name "*.tsx" -o -name "*.ts" | grep -v node_modules | grep -v build | grep -v dist | xargs wc -l
```
