var express = require("express");
var router = express.Router();
let messageModel = require("../schemas/messages");
let { CheckLogin } = require("../utils/authHandler");
let { uploadAny } = require("../utils/uploadHandler");

// GET / - lấy tin nhắn cuối cùng của mỗi cuộc trò chuyện
router.get("/", CheckLogin, async function (req, res) {
    try {
        let currentUserId = req.user._id;

        let messages = await messageModel
            .find({ $or: [{ from: currentUserId }, { to: currentUserId }] })
            .populate("from", "username fullName avatarUrl")
            .populate("to", "username fullName avatarUrl")
            .sort({ createdAt: -1 });

        let conversationMap = new Map();
        for (const msg of messages) {
            let otherUserId = msg.from._id.toString() === currentUserId.toString()
                ? msg.to._id.toString()
                : msg.from._id.toString();
            if (!conversationMap.has(otherUserId)) {
                conversationMap.set(otherUserId, msg);
            }
        }

        res.send(Array.from(conversationMap.values()));
    } catch (error) {
        res.status(400).send({ message: error.message });
    }
});

// POST / - gửi tin nhắn (text hoặc file)
router.post("/", CheckLogin, uploadAny.single("file"), async function (req, res) {
    try {
        let currentUserId = req.user._id;
        let { to, text } = req.body;

        let messageContent = req.file
            ? { type: "file", text: req.file.path }
            : { type: "text", text: text };

        let newMessage = new messageModel({ from: currentUserId, to, messageContent });
        await newMessage.save();
        await newMessage.populate("from", "username fullName avatarUrl");
        await newMessage.populate("to", "username fullName avatarUrl");

        res.send(newMessage);
    } catch (error) {
        res.status(400).send({ message: error.message });
    }
});

// GET /:userID - lấy toàn bộ tin nhắn 2 chiều với userID
router.get("/:userID", CheckLogin, async function (req, res) {
    try {
        let currentUserId = req.user._id;
        let targetUserId = req.params.userID;

        let messages = await messageModel
            .find({
                $or: [
                    { from: currentUserId, to: targetUserId },
                    { from: targetUserId, to: currentUserId }
                ]
            })
            .populate("from", "username fullName avatarUrl")
            .populate("to", "username fullName avatarUrl")
            .sort({ createdAt: 1 });

        res.send(messages);
    } catch (error) {
        res.status(400).send({ message: error.message });
    }
});

module.exports = router;
