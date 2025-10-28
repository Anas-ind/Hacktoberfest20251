 forgotPassword: async (req: Request, res: Response) => {
    const ValidationBody = Joi.object({
      email: Joi.string().email().optional(),
      mobileNo: Joi.string().allow('').optional(),
      countryCode: Joi.string().optional()
    })
    try {
      // const { email } = req.body;
      const { value, error } = ValidationBody.validate(req.body);
      if (error) {
        return res.status(400).json({ message: error.details[0].message });
      }
      const { email, mobileNo, countryCode } = value;

      console.log("The value ", value);

      const user = await userService.getUserByEmailOrMobile(email, countryCode, mobileNo);
      console.log("The user found is ", user);

      if (!user) {
        return res.status(404).json({
          msg: StatusMsg.USERNOEMAILPHONE,
          status: StatusCode.NOT_FOUND
        });
      }

      // Generate password reset token

      const otp = generateOTP();
      const otpExpiry = Date.now() + 3 * 60 * 1000; // 3 min from now (ms)
      console.log("The otp is : ", otp, " and expiry is : ", otpExpiry);
      // Save OTP and expiry to database
      await userService.saveUserOTP(user.id, otp, BigInt(otpExpiry));

      // await prisma.user.update({ where: {  id: user.id }, data: { otp, otpExpiry: BigInt(otpExpiry) } });

      // ✅ Send Email
      if (email) {
        await sendEmail({
          to: user.email,
          subject: 'Password Reset - OTP',
          html: `Here is your OTP: <b>${otp}</b> (valid for 3 minutes)`
        });
        const client = getTwilioClient();
    
        await client.messages.create({
          body: `Your OTP for password reset is ${otp}. Valid for 3 minutes.`,
          from: process.env.TWILIO_PHONE_NUMBER,
          to: `${user.countryCode}${user.mobileNo}`
        });

      }

      // ✅ Send SMS (Twilio)
      if (mobileNo && countryCode) {
        console.log("The mobile number is:", user.mobileNo);
        console.log("Twilio SID:", process.env.TWILIO_ACCOUNT_SID);
        console.log("Twilio Token:", process.env.TWILIO_AUTH_TOKEN);
        console.log("Twilio Phone:", process.env.TWILIO_PHONE_NUMBER);
        console.log(`${countryCode}${user.mobileNo}`)
        const client = getTwilioClient();

        await client.messages.create({
          body: `Your OTP for password reset is ${otp}. Valid for 3 minutes.`,
          from: process.env.TWILIO_PHONE_NUMBER,
          to: `${countryCode}${mobileNo}`
        });
      }

      return res.json({ status: StatusCode.SUCCESS, message: StatusMsg.PASSWORD_RESET });
    } catch (error) {
      console.error("Error in userController.forgotPassword:", error);
      return res.status(500).json({ status: StatusCode.ERROR, message: StatusMsg.INTERNAL_SERVER_ERROR, error });
    }
  },
