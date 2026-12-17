
import { FileText, HomeIcon, Images, Info, Paperclip, Pencil, Send, Smile, Trash2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom';
import EmojiPicker from 'emoji-picker-react';
// import bgImage from "../assets/grp-chat-bg.jpg";
 import bgImage from "../assets/grp-chat.jpg";
import AddMembersModal from './AddMembersModal.jsx';
import GroupViewModal from './GroupViewModal.jsx';
import ExitGroupModal from './ExitGroupModal.jsx';
import { Link } from 'react-router-dom';
import { useClearUserConversationMutation, useDeleteGroupMessageMutation, useExitGroupMutation, useFetchAllGroupDetailsQuery, useFetchGroupMessageQuery, useGetUserDetailsQuery, useUploadPresignedUrlMutation } from '../redux/api.js';
import { LoadingMessage } from './Spinner.jsx';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import GroupPermission from './GroupPermission.jsx';
import ClearUserChatModal from './ClearUserChatModal.jsx';
import { createSocketConnection } from '../utils/socket-client.js';
import axios from 'axios';
import GroupMessageContent from './GroupMessageContent.jsx';
import useLogout from '../hooks/useLogout.js';



const GroupMessage = () => {

    let {id} = useParams();
    let menuRef = useRef();

    let logoutHandler = useLogout(); 

    let navigate = useNavigate();

    let { data: { data: grpMessage } = [], 
        isLoading: isGroupLoading, 
        error: groupMessageError, 
        refetch : refetchGrpMsg 
    } = useFetchGroupMessageQuery(id);

    let { data : {data : currentUser} = {}, isLoading : isCurUserLoading} = useGetUserDetailsQuery();
    let [exitGroup, { isLoading: isExitSubmitting }] = useExitGroupMutation();
    let { data: { data: groupDetails } = [], refetch : refetchGroupDeatils } = useFetchAllGroupDetailsQuery();
    let [clearMessages] = useClearUserConversationMutation();
    let [uploadFiles] = useUploadPresignedUrlMutation();
    let [deleteGroupMessage] = useDeleteGroupMessageMutation()

    const [moreInfo, setMoreInfo] = useState(false);  // more info button in header
    const [fileIcons, setFileIcons] = useState(false);  // icons in send message
    const fileInputRef = useRef(null);  // for selecting images/videos
    const documentRef = useRef(null); // for selecting pdf/word
    const [fileLoading, setFileLoading] = useState(false);
    const [message, setMessage] = useState("");
    const scrollBar = useRef();
    // const [isDoubleClicked, setIsDoubleClicked] = useState(false); 
    const [textEdited, setTextEdited] = useState(false);  // using for adding or editing text
    const [editMessageId, setEditMessageId] = useState(null);

    // for file upload
    const [selectedFile, setSelectedFile] = useState(null);
    const [filePreview, setFilePreview] = useState(null);

    const [showEmojiPicker, setShowEmojiPicker] = useState(false); // emoji picker visibility
    const emojiPickerRef = useRef(null);

    const [activeModal, setActiveModal] = useState(null); 
    // values --> 'addMember' | 'removeMember' | 'groupInfo' | 'clearChat' | 'block' | 'exitGroup'

    useEffect(()=>{
        scrollBar.current?.scrollIntoView({behavior : "smooth"});
    },[])

    // close menu/search on Escape
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                setMoreInfo(false);
                setFileIcons(false);
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, []);

    useEffect(() => {
        
        if (!id || !currentUser?._id) return;
        let socket = createSocketConnection();
        let currentUserId = currentUser?._id;
        let name = currentUser?.name || "A member";

        // handle notification when someone joins
        let notifyWhenUsersJoin = ({ groupId, userId, name}) => {
    
            if (groupId === id && userId !== currentUserId) {
                toast(`${name || "Random"} joined the group `,{icon: "🎉", duration:2500});
            }
        };

        let handleReceiveMessage = ()=>{
            refetchGrpMsg();
        }
    
        let joinGroupChat = () => {
            socket.emit("group:join", {
                groupId: id,
                userId: currentUserId,
                name: name, // Send name so others can read it
            });
        };

        socket.on("group:memberActive", notifyWhenUsersJoin);
        socket.on("receiveGroupMessage", handleReceiveMessage);

        if (socket.connected) {
            joinGroupChat();
        } else {
            socket.once("connect", joinGroupChat);
        }

        return () => {
            socket.emit("group:leave", { groupId: id, userId: currentUserId });
            socket.off("group:memberActive", notifyWhenUsersJoin);
            socket.off("connect", joinGroupChat); 
            socket.off("receiveGroupMessage", handleReceiveMessage);

        };
    }, [id, currentUser?._id]);
    
    const closeModal = () => setActiveModal(null);

    let handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setSelectedFile(file);
        if (file.type.startsWith("image/") || file.type.startsWith("video/")) {
            const previewUrl = URL.createObjectURL(file);
            setFilePreview(previewUrl);
        } else {
            setFilePreview(null);
        }
        // Close attachment menu
        setFileIcons(false);
    };

    if(isGroupLoading || isCurUserLoading){
        return <LoadingMessage />
    }

    if(groupMessageError){
        return (<blockquote className='text-center my-10 text-red-500 text-lg'>{groupMessageError?.data?.message}</blockquote>)
    }

    let groupedMessages = grpMessage?.allMessages.reduce((groups, message) => {
        let date = new Date(message.createdAt).toLocaleDateString("en-IN");

        if (!groups[date]) {
            groups[date] = [];
        }

        groups[date].push(message);
        return groups;
    }, {});

    const handleLeaveGroup = async(id)=>{
      try {
            let res = await exitGroup(id).unwrap();
            if (res?.success) {
                toast.success(res.message);
                closeModal();
                refetchGroupDeatils();
                setTimeout(()=>{
                    navigate("/group");
                },1200);               
            }
        } catch (error) {
            toast.error(error?.message || "Some Error in Exiting Group");
        }
    }

    const handleCLearUserMessages = async()=>{
        try {
            let res = await clearMessages(id).unwrap();
            if(res.success){
                toast.success(res.message);
                closeModal();
                refetchGrpMsg();
            }
        } catch (error) {
            toast.error(error?.message || "Some Error in Clearing Messages");
        }
    }

    const handleSendMessage = async()=>{
        try {
            if (!message?.trim() && !selectedFile) return;

            let messageData = {
                groupId : id,
                // senderId : currentUser?._id,
                type : "text",
                text: message?.trim() || null,
                file: null,
                messageId : editMessageId,
                isEdit : textEdited
            };

            if (selectedFile) 
            {
                let data = {
                    fileName: selectedFile.name,
                    fileType: selectedFile.type,
                };

                setFileLoading(true);
                let res = await uploadFiles(data).unwrap();

                let { uploadUrl, key, publicUrl } = res.data;

                await axios.put(uploadUrl, selectedFile, {
                    headers: {
                    "Content-Type":
                        selectedFile.type || "application/octet-stream",
                    },
                    onUploadProgress: (progressEvent) => {
                        if (!progressEvent.total) return;

                        let percentCompleted = Math.round(
                            (progressEvent.loaded * 100) / progressEvent.total
                        );

                        console.log(`Upload Progress: ${percentCompleted}%`);
                    },
                });
                setFileLoading(false);

                // Determine message type
                let isImage = selectedFile.type.startsWith("image/");
                let isVideo = selectedFile.type.startsWith("video/");

                messageData.type = isImage || isVideo ? "media" : "document";

                messageData.file = {
                    url: publicUrl,
                    key,
                    fileName: selectedFile.name,
                    mimeType: selectedFile.type,
                    size: selectedFile.size,
                };
            }

            let socket = createSocketConnection();
            socket.emit("sendGroupMessage",messageData, (response)=>{
                
                if (!response.success) {
                    toast.error(response.message || "Something went wrong");
                    setFileLoading(false);
                    return;
                }
            });

            setMessage("");
            setSelectedFile(null);
            setEditMessageId(null);
            setTextEdited(false);

        } catch (error) {
            toast.error(error.message || "Some error in uploading");
            setFileLoading(false);
        }
    }

    const handleDeleteGroupMessage = async(mid,gid)=>{
        try {
            let res =  await deleteGroupMessage({id:gid, messageId:mid}).unwrap();
            if(res.success){
                toast.success(res.message);
                refetchGrpMsg();
            }
        } catch (error) {
            // console.error("error ", error);
            toast.error(error?.message || "Some Error in Deleting Message");
        }
    }

    return (
    <>
    <main className="max-w-4xl w-full mx-auto h-[calc(100dvh-1rem)] flex flex-col backdrop-blur-sm my-2">
        <img
            src={bgImage}
            alt="background"
            className="absolute inset-0 w-full h-full object-cover -z-10"
        />
       <header className="shrink-0 flex items-center justify-between gap-2 bg-emerald-700 text-white px-3 sm:px-4 py-3 shadow-sm border-b border-emerald-800">
            <nav className="flex items-center gap-3 min-w-0 flex-1">
                <img
                    src={grpMessage?.group?.groupAvatar?.url}
                    alt={"Group Avatar"}
                    className="h-10 w-10 rounded-full object-cover shrink-0 ring-2 ring-emerald-300/40 hover:scale-105 transition-transform duration-200"
                />
                <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold text-white truncate inline">
                        {grpMessage?.group?.groupName}
                    </h2>
                    <h4 className="text-xs font-medium text-emerald-200 inline">
                        &nbsp; {grpMessage?.group?.description}
                    </h4>
                    <h4 className="text-xs text-emerald-100/75 truncate">
                        {grpMessage?.group?.members?.length}&nbsp;
                        <span className='font-bold'>Members : </span>{grpMessage?.group?.members
                            ?.map(mem => mem?.userId?.name).filter(Boolean).join(", ")
                        }
                    </h4>
                    {/* <h4 className="text-xs text-emerald-100/75 truncate">Online Members</h4> */}
                </div>
            </nav>

            <nav className="flex items-center gap-1 shrink-0">
                <div className="relative shrink-0" ref={menuRef}>
                    <button className='rounded-full p-2'>
                        <Link to={"/group"}>
                            <HomeIcon size={20}  className={"text-gray-300"}/>
                        </Link>
                    </button>
                    <button
                        onClick={() => setMoreInfo(!moreInfo)}
                        className="rounded-full p-2 transition hover:bg-white/10"
                    >
                        <Info size={20} className={"text-gray-300"} />
                    </button>

                    {moreInfo && (
                    <ul className="menu absolute right-0 top-full mt-1 z-50 w-26 rounded-box bg-base-100 shadow-xl">
                        <li>
                        <button onClick={() => setActiveModal('groupInfo')} className="text-[12px]">Group Info</button>
                        </li>
                        <li>
                        <button onClick={() => setActiveModal('addMember')} className="text-[12px]">Add</button>
                        </li>
                        <li>
                        <button onClick={() => setActiveModal('clearChat')} className="text-[12px]">Clear Chat</button>
                        </li>                       
                        <li>
                        <button onClick={() => setActiveModal('exitGroup')} className="text-[12px]">Exit Group</button>
                        </li>
                        <li>
                        <button onClick={() => setActiveModal('permission')} className="text-[12px]">Permission</button>
                        </li>
                        <li>
                        <button onClick={logoutHandler} className="text-[12px]">Logout</button>
                        </li>
                    </ul>
                    )}
                </div>
            </nav>
        </header>

        <section className='flex-1 min-h-0 overflow-y-auto p-2 space-y-1'>
            {Object.entries(groupedMessages).map(([date, msg])=>(
                <nav key={date} >
                     <div className="flex justify-center my-2">
                        <span className="px-3 py-1 rounded-full bg-green-700 text-[10px]">
                            {date}
                        </span>
                    </div>
                    {msg?.map((m)=>{
                        let isMine = m?.senderId?._id == currentUser?._id;
                        let others = m?.senderId?.name;
                        let onlyTextCanBeEdited = m.type === "text";                    
                        return(
                        <div ref={scrollBar} key={m?._id} className={`px-2 py-0.5 rounded-lg text-sm chat ${isMine? "chat-end": "chat-start"}`}>
                            <span className="chat-header text-[10px]">{dayjs(m?.createdAt).format("HH:mm")}</span>
                            <div  
                                className={`chat-bubble select-none ${isMine? "chat-bubble-neutral": "chat-bubble-primary"}`}
                            >                               
                                <GroupMessageContent message={m}/>
                            </div>
                            <div className="chat-footer opacity-50 flex items-center gap-2">                                   
                                <span className="text-[11px]">
                                    { isMine ? "You" : others}
                                </span>  
                                {onlyTextCanBeEdited && isMine && <Pencil
                                    size={16}
                                    className="cursor-pointer text-warning"
                                    onClick={() => {setMessage(m.text), setTextEdited(true), setEditMessageId(m._id)}}
                                />}
                                {isMine && <Trash2
                                    size={16}
                                    className="cursor-pointer text-red-600 hover:animate-bounce"
                                    onClick={() => handleDeleteGroupMessage(m._id,m.groupId)}
                                /> }    
                            </div>
                        </div>
                        )
                    })}
                </nav>
            ))}
        </section>

        <footer className="shrink-0 flex items-center gap-2 px-2 py-2 backdrop-blur-sm">
            <div className="relative">
                <button
                    onClick={() => setFileIcons(!fileIcons)}
                    className="rounded-full p-1.5 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
                >
                    <Paperclip size={16} className="text-gray-500 dark:text-gray-400" />
                </button>

                {fileIcons && (
                    <ul className="menu absolute bottom-11.5 left-0 z-50 w-14 rounded-box bg-base-100 shadow-lg">
                        <li>
                            <button title="Image/Video" onClick={() => fileInputRef.current?.click()}>
                                <Images size={18} />
                            </button>
                        </li>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*,video/*"
                            className="hidden"
                            onChange={handleFileChange}
                        />
                        <li>
                            <button title="Files" onClick={() => documentRef.current?.click()}>
                                <FileText size={18} />
                            </button>
                        </li>

                        <input
                            ref={documentRef}
                            type="file"
                            accept="application/pdf, application/msword"
                            className="hidden"
                            onChange={handleFileChange}
                        />
                    </ul>
                )}
            </div>

            {selectedFile && (
                <div className="mb-2 flex items-center gap-2 rounded-lg bg-gray-100 p-2 dark:bg-gray-800">
                    {filePreview && selectedFile.type.startsWith("image/") ? (
                        <img
                            src={filePreview}
                            alt={selectedFile.name}
                            className="h-14 w-14 rounded-md object-cover"
                        />
                    ) : filePreview && selectedFile.type.startsWith("video/") ? (
                        <video
                            src={filePreview}
                            className="h-14 w-14 rounded-md object-cover"
                        />
                    ) : (
                        <FileText
                            size={30}
                            className="text-gray-500"
                        />
                    )}

                    <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-light">
                            {selectedFile.name}
                        </p>

                        <p className="text-xs text-gray-500">
                            {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                    </div>

                    {/* Remove attachment */}
                    <button
                        type="button"
                        onClick={() => {
                            if (filePreview) {
                                URL.revokeObjectURL(filePreview);
                            }
                            setSelectedFile(null);
                            setFilePreview(null);
                        }}
                        className="rounded-full p-1 hover:bg-gray-200 dark:hover:bg-gray-700"
                    >
                        ✕
                    </button>
                </div>
            )}

            {!selectedFile && (
                <input
                    type="text"
                    value={message}
                    // onChange={(e)=> setMessage(e.target.value)}
                    onChange={(e)=>{
                        let val = e.target.value;
                        if(val){
                            setMessage(val);
                        }else{
                            setMessage("");
                            setEditMessageId(null);
                            setTextEdited(false);
                        }
                    }}
                    placeholder="Type a message..."
                    className="flex-1 bg-transparent px-1 py-2.5 text-sm text-gray-800 outline-none placeholder:text-orange-400 dark:text-gray-200"
                />         
            )}
           
            {!selectedFile && 
                <button onClick={()=> setShowEmojiPicker(!showEmojiPicker)} className="rounded-full p-1.5 transition-colors hover:bg-black/5 dark:hover:bg-white/10">
                    <Smile size={18} className="text-gray-500 dark:text-gray-400" />
                </button>}
            
            {showEmojiPicker && (
                <div 
                    ref={emojiPickerRef}
                    className="absolute bottom-11.5 right-0 z-50"
                >
                    <EmojiPicker 
                        onEmojiClick={(e) => setMessage(prev=> prev + e.emoji)}
                        width={300}
                        height={320}
                        theme="dark"
                    />
                </div>
            )}

            {/* handle send */}
            <button
                onClick={handleSendMessage}
                className={`rounded-full ${fileLoading ?"cursor-not-allowed": "cursor-pointer"}  bg-indigo-400 p-2 text-white shadow-md transition-colors hover:bg-indigo-600`}
            >
                <Send size={14} />
            </button>
        </footer>
    </main>

        <GroupViewModal 
            grpMessage={grpMessage} 
            currentUser={currentUser}  
            isOpen={activeModal === 'groupInfo'}  
            onClose={closeModal}
        />

        <AddMembersModal
            groupMembers={grpMessage?.group?.members}
            id={id} 
            isOpen={activeModal === 'addMember'}  
            onClose={closeModal}
            refetchGrpMsg={refetchGrpMsg} 
        />

        <ExitGroupModal  
            groupInfo={grpMessage?.group} 
            isOpen={activeModal === 'exitGroup'}  
            onClose={closeModal}
            onSuccess = {handleLeaveGroup}
        />

        <GroupPermission   
            groupInfo={grpMessage?.group} 
            currentUser={currentUser}  
            isOpen={activeModal === 'permission'} 
            onClose={closeModal}
            refetchGrpMsg ={refetchGrpMsg}
        />

        <ClearUserChatModal 
            isOpen={activeModal === 'clearChat'}
            onClose={closeModal} 
            onSuccess={handleCLearUserMessages}
        />

    </>
    )
}

export default GroupMessage;
