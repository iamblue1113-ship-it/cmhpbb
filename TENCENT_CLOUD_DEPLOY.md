# 腾讯云部署说明

本项目建议部署到腾讯云轻量应用服务器或 CVM，不建议直接部署到 EdgeOne Pages 静态托管。

原因：当前排班系统包含 Next.js API 和本地数据文件 `.data/schedule.json`。轻量应用服务器有持久磁盘，能稳定保存成员和排班调整；静态托管或部分 Serverless 环境的文件系统不适合保存这类后台数据。

## 一、购买服务器

1. 打开腾讯云轻量应用服务器。
2. 新建实例。
3. 地域选择靠近同事的位置，例如广州、上海、北京。
4. 镜像建议选择：
   - 应用模板
   - Web 开发场景
   - Node.js
5. 防火墙放行：
   - `80`
   - `443`
   - `22`

## 二、上传代码

登录服务器后执行：

```bash
mkdir -p /www/order-review-schedule
cd /www/order-review-schedule
git clone https://github.com/iamblue1113-ship-it/8fanglaicai.git .
```

如果服务器没有 git，先安装：

```bash
yum install -y git
```

Ubuntu 系统使用：

```bash
apt update
apt install -y git
```

## 三、配置管理密码

在服务器项目目录创建 `.env.local`：

```bash
cd /www/order-review-schedule
cat > .env.local <<'EOF'
ADMIN_PASSWORD=Aa123456
EOF
```

## 四、保留本地排班数据

如果要保留本机现有成员和手动调整数据，需要把本地文件：

```text
C:\Users\38969\Documents\自动排班\.data\schedule.json
```

上传到服务器：

```text
/www/order-review-schedule/.data/schedule.json
```

服务器上先创建目录：

```bash
mkdir -p /www/order-review-schedule/.data
```

## 五、安装依赖并构建

```bash
cd /www/order-review-schedule
npm install
npm run build
```

## 六、用 PM2 后台运行

安装 PM2：

```bash
npm install -g pm2
```

启动项目：

```bash
cd /www/order-review-schedule
pm2 start ecosystem.config.cjs
pm2 save
```

检查运行状态：

```bash
pm2 status
pm2 logs order-review-schedule
```

设置开机自启：

```bash
pm2 startup
```

执行命令输出中提示的那一行 `sudo ...` 命令，然后再执行：

```bash
pm2 save
```

## 七、配置 Nginx 访问

创建 Nginx 配置：

```bash
cat > /etc/nginx/conf.d/order-review-schedule.conf <<'EOF'
server {
    listen 80;
    server_name _;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF
```

检查并重载：

```bash
nginx -t
systemctl reload nginx
```

然后用服务器公网 IP 访问：

```text
http://你的服务器公网IP
```

## 八、绑定域名

在阿里云 DNS 解析中添加：

| 主机记录 | 记录类型 | 记录值 |
| --- | --- | --- |
| `@` | `A` | 服务器公网 IP |
| `www` | `A` | 服务器公网 IP |

如果服务器在中国大陆，域名正式使用前通常需要完成 ICP 备案。未备案时，建议先用服务器公网 IP 测试。

## 九、后续更新代码

以后你在 GitHub 上传新代码后，服务器执行：

```bash
cd /www/order-review-schedule
git pull
npm install
npm run build
pm2 restart order-review-schedule
```
