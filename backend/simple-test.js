const http = require('http');

console.log('测试注册API...');

const data = JSON.stringify({
  email: 'test-user-' + Date.now() + '@example.com',
  password: 'test123456',
  name: '测试用户',
  role: 'OWNER'
});

const options = {
  hostname: 'localhost',
  port: 3003,
  path: '/api/auth/register',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(data)
  }
};

const req = http.request(options, (res) => {
  console.log('状态码:', res.statusCode);
  let body = '';
  res.on('data', (chunk) => body += chunk);
  res.on('end', () => {
    console.log('响应:', body);
    if (res.statusCode === 200) {
      console.log('\n✅ 注册测试通过!');
      
      const result = JSON.parse(body);
      const token = result.token;
      console.log('\n\n测试创建宠物...');
      
      const petData = JSON.stringify({
        name: '旺财',
        species: 'DOG',
        breed: '金毛',
        gender: 'MALE',
        birthDate: '2023-01-15'
      });
      
      const petOptions = {
        hostname: 'localhost',
        port: 3003,
        path: '/api/pets',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(petData),
          'Authorization': 'Bearer ' + token
        }
      };
      
      const petReq = http.request(petOptions, (petRes) => {
        console.log('宠物创建状态码:', petRes.statusCode);
        let petBody = '';
        petRes.on('data', (chunk) => petBody += chunk);
        petRes.on('end', () => {
          console.log('宠物创建响应:', petBody);
          if (petRes.statusCode === 201) {
            console.log('\n✅ 创建宠物测试通过!');
            
            const pet = JSON.parse(petBody);
            const petId = pet.id;
            
            console.log('\n\n测试获取疫苗计划...');
            
            const vacOptions = {
              hostname: 'localhost',
              port: 3003,
              path: '/api/pets/' + petId + '/vaccination-plan',
              method: 'GET',
              headers: {
                'Authorization': 'Bearer ' + token
              }
            };
            
            const vacReq = http.request(vacOptions, (vacRes) => {
              console.log('疫苗计划状态码:', vacRes.statusCode);
              let vacBody = '';
              vacRes.on('data', (chunk) => vacBody += chunk);
              vacRes.on('end', () => {
                console.log('疫苗计划响应:', vacBody);
                if (vacRes.statusCode === 200) {
                  const vaccines = JSON.parse(vacBody);
                  console.log('\n✅ 疫苗计划生成成功! 共', vaccines.length, '条');
                  console.log('\n🎉 所有核心功能测试通过!');
                }
              });
            });
            vacReq.on('error', (e) => console.error('疫苗计划请求错误:', e));
            vacReq.end();
            
          }
        });
      });
      petReq.on('error', (e) => console.error('宠物请求错误:', e));
      petReq.write(petData);
      petReq.end();
      
    }
  });
});

req.on('error', (e) => {
  console.error('请求错误:', e);
});

req.write(data);
req.end();
