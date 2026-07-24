// Lambda Handler (index.js)
const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');

const dynamo = new AWS.DynamoDB.DocumentClient();
const s3 = new AWS.S3();
const ses = new AWS.SES({ region: 'us-east-1' });  // Change to your SES region

const TABLE_NAME = process.env.TABLE_NAME;       // BirthdayReminders
const BUCKET_NAME = process.env.BUCKET_NAME;     // Your S3 bucket
const SENDER_EMAIL = process.env.SENDER_EMAIL;   // Verified SES sender email

exports.handler = async (event) => {
  const method = event.httpMethod;
  const path = event.path || event.resource;
  let response;

  try {
    if (method === "GET" && path === "/birthdays") {
      response = await getBirthdays();
    } else if (method === "POST" && path === "/birthday") {
      const body = JSON.parse(event.body);
      response = await addOrUpdateBirthday(body);
    } else if (method === "DELETE" && path.startsWith("/birthday/")) {
      const id = event.pathParameters.id;
      response = await deleteBirthday(id);
    } else if (method === "GET" && path === "/upload-url") {
      const fileName = event.queryStringParameters.filename;
      response = await generateUploadUrl(fileName);
    } else if (method === "POST" && path === "/notify") {
      const body = JSON.parse(event.body);
      response = await sendEmailNotification(body);
    } else {
      response = {
        statusCode: 404,
        body: JSON.stringify({ message: "Not Found" }),
      };
    }
  } catch (err) {
    console.error(err);
    response = {
      statusCode: 500,
      body: JSON.stringify({ message: "Server Error", error: err.message }),
    };
  }

  return {
    ...response,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*", // For CORS - adjust in prod
    },
  };
};

// Get all birthdays
async function getBirthdays() {
  const params = {
    TableName: TABLE_NAME,
  };

  const data = await dynamo.scan(params).promise();
  return {
    statusCode: 200,
    body: JSON.stringify(data.Items),
  };
}

// Add or update birthday
async function addOrUpdateBirthday(birthday) {
  // If no id, create one
  if (!birthday.id) {
    birthday.id = uuidv4();
  }

  const params = {
    TableName: TABLE_NAME,
    Item: birthday,
  };

  await dynamo.put(params).promise();

  return {
    statusCode: 200,
    body: JSON.stringify({ message: "Saved", id: birthday.id }),
  };
}

// Delete birthday by id
async function deleteBirthday(id) {
  if (!id) {
    return { statusCode: 400, body: JSON.stringify({ message: "ID missing" }) };
  }

  const params = {
    TableName: TABLE_NAME,
    Key: { id },
  };

  await dynamo.delete(params).promise();

  return {
    statusCode: 200,
    body: JSON.stringify({ message: "Deleted" }),
  };
}

// Generate presigned URL for image upload to S3
async function generateUploadUrl(fileName) {
  if (!fileName) {
    return { statusCode: 400, body: JSON.stringify({ message: "Filename required" }) };
  }

  const params = {
    Bucket: BUCKET_NAME,
    Key: `images/${uuidv4()}_${fileName}`,
    Expires: 60, // URL valid for 60 seconds
    ContentType: "image/*",
    ACL: "public-read",
  };

  const uploadUrl = await s3.getSignedUrlPromise('putObject', params);

  return {
    statusCode: 200,
    body: JSON.stringify({ uploadUrl, key: params.Key }),
  };
}

// Send email notification via SES
async function sendEmailNotification({ id, email }) {
  if (!id || !email) {
    return { statusCode: 400, body: JSON.stringify({ message: "ID and email required" }) };
  }

  // Fetch birthday data
  const birthday = await dynamo.get({
    TableName: TABLE_NAME,
    Key: { id },
  }).promise();

  if (!birthday.Item) {
    return { statusCode: 404, body: JSON.stringify({ message: "Birthday not found" }) };
  }

  // Compose email content
  const { name, birthdate, gift, imageUrl } = birthday.Item;
  const bodyHtml = `
    <h3>Birthday Reminder</h3>
    <p><strong>Name:</strong> ${name}</p>
    <p><strong>Birthdate:</strong> ${new Date(birthdate).toLocaleDateString()}</p>
    <p><strong>Gift Idea:</strong> ${gift || 'N/A'}</p>
    ${imageUrl ? `<img src="${imageUrl}" alt="Profile image" width="150" />` : ''}
  `;

  const params = {
    Destination: { ToAddresses: [email] },
    Message: {
      Body: { Html: { Charset: "UTF-8", Data: bodyHtml } },
      Subject: { Charset: "UTF-8", Data: `Birthday Reminder for ${name}` },
    },
    Source: SENDER_EMAIL,
  };

  await ses.sendEmail(params).promise();

  return {
    statusCode: 200,
    body: JSON.stringify({ message: "Email sent" }),
  };
}
