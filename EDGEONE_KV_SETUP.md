# EdgeOne KV 持久化设置

当前项目在 EdgeOne Pages 上需要绑定 KV，管理模式保存的数据才不会在刷新或换设备后重置。

## 一、创建 KV 命名空间

1. 打开腾讯云 EdgeOne 控制台。
2. 进入 Pages 项目。
3. 找到 `存储` / `KV Storage`。
4. 新建 KV 命名空间，名称建议：

```text
order_schedule
```

## 二、绑定到 Pages 项目

在当前 Pages 项目里绑定这个 KV 命名空间。

变量名必须填写：

```text
SCHEDULE_KV
```

代码会优先读取 `SCHEDULE_KV`。如果变量名写错，保存数据仍然会重置。

## 三、设置管理密码

在 Pages 项目环境变量里新增：

```text
ADMIN_PASSWORD=Aa123456
```

可以把 `Aa123456` 换成你自己的密码。

## 四、重新部署

绑定 KV 和设置密码后，必须重新部署一次。

部署完成后测试：

1. 打开网页。
2. 进入管理模式。
3. 修改成员或排班。
4. 刷新页面。
5. 如果内容还在，说明 KV 已经生效。

## 五、当前代码的接口说明

线上 EdgeOne 会优先访问：

```text
/eo-api/schedule
/eo-api/admin/members
/eo-api/admin/overrides
/eo-api/admin/regenerate
```

本地预览没有 EdgeOne KV 时，会自动回退到原来的：

```text
/api/schedule
/api/admin/members
/api/admin/overrides
/api/admin/regenerate
```
