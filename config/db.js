const mongoose = require('mongoose');

const connectDB = async (mongoUri = process.env.MONGODB_URI) => {
  try {
    if (!mongoUri) {
      throw new Error('Thieu bien moi truong MONGODB_URI');
    }

    const connection = await mongoose.connect(mongoUri);
    console.log(`MongoDB da ket noi: ${connection.connection.host}`);
  } catch (error) {
    console.error(`Loi ket noi MongoDB: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
