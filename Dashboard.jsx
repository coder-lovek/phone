import React, { useEffect, useRef, useState } from "react";
import Layout from "../Layouts/Layout/Layout";
import AuthService from "../../services/AuthService";
import Calling from "../Calling/Calling";
import socketInstance from "../../socket";
import Peer from "simple-peer";
import "./Dashboard.css";

function Dashboard() {
  const socket = socketInstance.getSocket();
  const userData = AuthService.getUserData();

  const myVideo = useRef(null);
  const userVideo = useRef(null);
  const connectionRef = useRef(null);

  const callerRef = useRef(""); // latest caller socket id
  const meRef = useRef(""); // latest my socket id

  const [stream, setStream] = useState(null);
  const [me, setMe] = useState("");
  const [receivingCall, setReceivingCall] = useState(false);
  const [caller, setCaller] = useState(""); // keep in state for UI; also mirror to callerRef
  const [callerName, setCallerName] = useState("");
  const [callerSignal, setCallerSignal] = useState("");
  const [callAccepted, setCallAccepted] = useState(false);
  const [callEnded, setCallEnded] = useState(false);

  // keep refs in sync so socket handlers always have newest values
  const setCallerSafe = (val) => {
    callerRef.current = val;
    setCaller(val);
  };
  const setMeSafe = (val) => {
    meRef.current = val;
    setMe(val);
  };

  useEffect(() => {
    // join the room / register user
    socket.emit("join", { id: userData._id, name: userData.name });

    // get media
    let mounted = true;
    navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((currentStream) => {
        if (!mounted) return;
        setStream(currentStream);
        if (myVideo.current) {
          myVideo.current.srcObject = currentStream;
        }
      })
      .catch((err) => {
        console.error("getUserMedia error:", err);
      });

    // socket listeners
    socket.on("me", (id) => {
      setMeSafe(id);
    });

    // when someone calls this user
    socket.on("callToUser", (data) => {
      setReceivingCall(true);
      setCallerSafe(data.from); // from is caller's socket.id
      setCallerName(data.name);
      setCallerSignal(data.signal);
    });

    // when other side rejects
    socket.on("callRejected", (data) => {
      // inform user and cleanup local state
      alert(`Call was rejected by ${data.name}`);
      cleanupCall();
    });

    // remote ended call
    socket.on("callEnded", (data) => {
      // optional: show message from data.name
      if (data && data.name) {
        // small notification (optional)
        // console.log(`Call ended by ${data.name}`);
      }
      cleanupCall();
    });

    // someone disconnected
    socket.on("disconnectUser", (data) => {
      // if either the caller or me matches disconnected socket, cleanup
      const disconnectedId = data?.disUser;
      if (!disconnectedId) return;
      if (callerRef.current === disconnectedId || meRef.current === disconnectedId) {
        cleanupCall();
      }
    });

    // cleanup on unmount
    return () => {
      mounted = false;
      // remove listeners
      socket.off("me");
      socket.off("callToUser");
      socket.off("callRejected");
      socket.off("callEnded");
      socket.off("disconnectUser");
      // clean local resources
      cleanupCall();
    };
    // intentionally only run once on mount/unmount (socket is stable)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initiate a call to a user (userId)
  const callToUser = (id) => {
    if (!stream) {
      console.warn("Media stream not available yet. Try again in a moment.");
      return;
    }

    const peer = new Peer({
      initiator: true,
      trickle: false,
      stream: stream,
    });

    // send our offer to the callee via server
    peer.on("signal", (data) => {
      socket.emit("call-to-user", {
        callToUserId: id, // the target user's id (not socket id)
        signalData: data,
        name: userData.name,
      });
    });

    // when remote stream arrives, attach to remote video element
    peer.on("stream", (remoteStream) => {
      if (userVideo.current) {
        userVideo.current.srcObject = remoteStream;
      }
    });

    // handle the callee answering — use once so repeated calls don't accumulate handlers
    socket.once("callAccepted", (data) => {
      setCallAccepted(true);
      setCallerSafe(data.from); // the responder's socket id
      if (peer && data.signal) {
        peer.signal(data.signal);
      }
    });

    connectionRef.current = peer;
  };

  const handleRejectCall = () => {
    try {
      socket.emit("reject-call", { to: callerRef.current, name: userData.name });
    } catch (e) {
      console.warn("reject-call emit failed:", e);
    }
    setReceivingCall(false);
    setCallAccepted(false);
    // cleanup local resources
    cleanupCall();
  };

  const handleAnswerCall = () => {
    if (!callerSignal) {
      console.error("callerSignal is undefined — cannot answer.");
      return;
    }
    if (!stream) {
      console.error("Local stream not ready — cannot answer.");
      return;
    }

    setCallAccepted(true);

    const peer = new Peer({
      initiator: false,
      trickle: false,
      stream: stream,
    });

    // send our answer back to caller
    peer.on("signal", (data) => {
      socket.emit("answer-call", {
        signal: data,
        to: callerRef.current,
      });
    });

    // attach remote stream when available
    peer.on("stream", (remoteStream) => {
      if (userVideo.current) {
        userVideo.current.srcObject = remoteStream;
      }
    });

    // apply the caller's offer
    peer.signal(callerSignal);

    connectionRef.current = peer;
  };

  // leave / end call locally and notify other peer
  const leaveCall = () => {
    try {
      socket.emit("end-call", { to: callerRef.current, name: userData.name });
    } catch (e) {
      console.warn("end-call emit failed:", e);
    }
    cleanupCall();
  };

  // cleanup peer + media tracks safely
  const cleanupCall = () => {
    setReceivingCall(false);
    setCallAccepted(false);
    setCallEnded(true);

    // Stop local media tracks first (prevents OperationError)
    try {
      if (stream) {
        stream.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch (err) {
            // ignore
          }
        });
      }
    } catch (err) {
      console.warn("Error stopping tracks:", err);
    }

    // detach videos
    try {
      if (userVideo.current) {
        userVideo.current.srcObject = null;
      }
      if (myVideo.current) {
        myVideo.current.srcObject = null;
      }
    } catch (err) {
      // ignore
    }

    // destroy peer connection after tracks stopped
    try {
      if (connectionRef.current) {
        connectionRef.current.destroy();
        connectionRef.current = null;
      }
    } catch (err) {
      console.warn("Error destroying peer:", err);
    }

    // clear local stream state
    setStream(null);
    setCaller("");
    callerRef.current = "";
  };

  return (
    <Layout socket={socket} callToUser={callToUser}>
      <div className="row">
        <div className="col-sm-6">
          <h4>Local Video</h4>
          <video
            ref={myVideo}
            autoPlay
            playsInline
            id="local-video"
            muted
          ></video>
        </div>

        <div className="col-sm-6">
          <h4>Remote Video</h4>
          <video ref={userVideo} autoPlay playsInline id="remote-video"></video>
        </div>
      </div>

      {receivingCall && !callAccepted ? (
        <Calling
          callerName={callerName}
          rejectCall={handleRejectCall}
          answerCall={handleAnswerCall}
        />
      ) : null}

      {callAccepted && !callEnded ? (
        <div className="container">
          <button className="btn btn-danger" onClick={leaveCall}>
            End call
          </button>
        </div>
      ) : null}
    </Layout>
  );
}

export default Dashboard;
