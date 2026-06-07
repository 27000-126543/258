const http = require('http');

function makeRequest(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const postData = data ? JSON.stringify(data) : null;
    const options = {
      hostname: 'localhost',
      port: 3003,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        ...(postData ? { 'Content-Length': Buffer.byteLength(postData) } : {}),
      },
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          const result = {
            statusCode: res.statusCode,
            data: body ? JSON.parse(body) : null,
          };
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(result);
          } else {
            reject(result);
          }
        } catch (e) {
          reject({ statusCode: res.statusCode, data: body, error: e });
        }
      });
    });

    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function runTests() {
  console.log('=== 开始 API 测试 ===\n');

  try {
    console.log('1. 测试用户注册...');
    const registerResult = await makeRequest('POST', '/api/auth/register', {
      email: 'node-test@example.com',
      password: 'test123456',
      name: 'Node测试用户',
      role: 'OWNER',
    });
    console.log('✅ 注册成功:', JSON.stringify(registerResult.data, null, 2));
    const token = registerResult.data.token;
    const userId = registerResult.data.user.id;

    console.log('\n2. 测试用户登录...');
    const loginResult = await makeRequest('POST', '/api/auth/login', {
      email: 'node-test@example.com',
      password: 'test123456',
    });
    console.log('✅ 登录成功:', JSON.stringify(loginResult.data, null, 2));

    console.log('\n3. 测试创建宠物...');
    const petResult = await makeRequest('POST', '/api/pets', {
      name: '小白',
      species: 'DOG',
      breed: '萨摩耶',
      gender: 'MALE',
      birthDate: '2023-06-01',
    });
    console.log('✅ 创建宠物成功:', JSON.stringify(petResult.data, null, 2));
    const petId = petResult.data.id;

    console.log('\n4. 测试获取宠物列表...');
    const petsResult = await makeRequest('GET', '/api/pets');
    console.log('✅ 获取宠物列表成功，共', petsResult.data.length, '只宠物');

    console.log('\n5. 测试获取宠物疫苗计划...');
    const vaccineResult = await makeRequest('GET', `/api/pets/${petId}/vaccination-plan`);
    console.log('✅ 获取疫苗计划成功，共', vaccineResult.data.length, '条疫苗记录');

    console.log('\n6. 测试获取宠物体检计划...');
    const checkupResult = await makeRequest('GET', `/api/pets/${petId}/checkup-plan`);
    console.log('✅ 获取体检计划成功，共', checkupResult.data.length, '条体检记录');

    console.log('\n=== 所有测试通过！🎉 ===');
  } catch (error) {
    console.error('❌ 测试失败:', error.statusCode || 'error', JSON.stringify(error.data || error, null, 2));
    process.exit(1);
  }
}

runTests();
