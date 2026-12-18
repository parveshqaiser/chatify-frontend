
import React, { useState, useEffect, useRef } from 'react';
import { Link} from 'react-router-dom';
import {User,Mail,Pencil,Camera,Lock,Image,FileText,Video,HardDrive,Users,
	MessageCircle,Send,ShieldCheck,Crown,UserX,ArrowUpRight,LogOut,AtSign,BadgeInfo,HomeIcon,
	Share2,X,
	CirclePlus,
	Link2Icon,
} from "lucide-react";

import {blockedUsers, platforms } from '../utils/constants';
import {
	useAddSocialLinksMutation, 
	useChangeAvatarMutation, 
	useGetUserDetailsQuery, 
	useGetUserProfileStatisticsQuery, 
	useGetUserGroupsQuery, 
	useRemoveSocialLinksMutation, 
	useUpdatePasswordMutation, 
	useUpdateProfileMutation, 
	useDeleteUserAccountMutation} from '../redux/api.js';
import toast from 'react-hot-toast';
import { LoadingMessage } from '../components/Spinner.jsx';
import dayjs from 'dayjs';
import useLogout from '../hooks/useLogout.js';
import ReactCrop from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import "../profile.css";

const UserProfile = () => {

	let { data: { data: userData } = {}, isLoading , isError,refetch} = useGetUserDetailsQuery();
	let {data : {data : userGroupData} ={}, isLoading : grpLoading} = useGetUserGroupsQuery();
	let {data : {data : userProfileStats} ={}, isLoading : statsLoading} = useGetUserProfileStatisticsQuery();

	let [updateProfle] = useUpdateProfileMutation();
	let [updatePassword] = useUpdatePasswordMutation();
	let [changeAvatar] = useChangeAvatarMutation();
	let [addSocials] = useAddSocialLinksMutation();
	let [removeSocials] = useRemoveSocialLinksMutation();
	let logoutHandler = useLogout();
	let [deleteAccount] = useDeleteUserAccountMutation();

	let [name, setName] = useState("");
	let [bio, setBio] = useState("");
	let [pwdValues, setPwdValues] = useState({
		password : "",
		newPassword : "",
		confirmPassword : "",
	});

	let [socialLinks, setSocialLinks] = useState([
		{handle: "", url :""}
	]);

	let profilePictureRef = useRef(null);

	let [showModal, setShowModal] = useState(false);
    let [selectedImage, setSelectedImage] = useState(null);
	let [completedCrop, setCompletedCrop] = useState(null);
	let [isBtnLoading, setIsBtnLoading] = useState(false);

	let cropImageRef = useRef();

    let [crop, setCrop] = useState({
        unit: '%',
        width: 80,
        height: 80,
        x: 10,
        y: 10
    });

	useEffect(() => {
		if (userData) {
			setName(userData?.name);
			setBio(userData?.bio);
		}
	},[userData]);

	if(isLoading || grpLoading || statsLoading){
		return(
			<LoadingMessage />
		)
	}
	
	if(isError){
		return <div className="flex items-center justify-center min-h-screen">
			<h2 className='text-xl text-red-500'>Some Error Occured While Trying to Fetch Profile Data.. Please Try again later</h2>
		</div>
	}

	const handleFileChange = (e)=>{
		let file = e.target.files[0];
		if (file) {
			if (file.size > 5 * 1024 * 1024) {
				return toast.error('File size should be less than 5MB');				
			}
			setSelectedImage(URL.createObjectURL(file));
			setShowModal(true);	
		}
	}

	let handleCancel = () => {
        setShowModal(false);
        setSelectedImage(null);
        setCrop({
            unit: '%',
            width: 80,
            height: 80,
            x: 10,
            y: 10
        });
        setCompletedCrop(null);
        if (profilePictureRef.current) {
            profilePictureRef.current.value = '';
        }
    };

	// Generate cropped image
    let getCroppedImg = (image, crop) => {
        const canvas = document.createElement('canvas');
        const scaleX = image.naturalWidth / image.width;
        const scaleY = image.naturalHeight / image.height;
        
        canvas.width = crop.width;
        canvas.height = crop.height;
        
        const ctx = canvas.getContext('2d');
        
        ctx.drawImage(
            image,
            crop.x * scaleX,
            crop.y * scaleY,
            crop.width * scaleX,
            crop.height * scaleY,
            0,
            0,
            crop.width,
            crop.height
        );
    
        return new Promise((resolve) => {
            canvas.toBlob((blob) => {
                resolve(blob);
            }, 'image/jpeg', 0.95);
        });
    };

	// api hit to change avatar
	const handleChangeAvatar = async() =>{
		if (!completedCrop || !cropImageRef.current) {
            return toast.error('Please crop the image first');
        }

		try {
			setIsBtnLoading(true);
			let croppedBlob = await getCroppedImg(cropImageRef.current, completedCrop);

			let formData = new FormData();
			formData.append("avatar", croppedBlob);

			let res = await changeAvatar(formData).unwrap();
			if(res.success){
				toast.success(res.message);
				setIsBtnLoading(false);
				await refetch();
			}

			setShowModal(false);
            setSelectedImage(null);
			setCompletedCrop(null);
            setCrop({
                unit: '%',
                width: 80,
                height: 80,
                x: 10,
                y: 10
            });

		} catch (error) {
			setIsBtnLoading(false);
			toast.error(error?.data?.message || error?.message || "Some Error in Uploading Avatar");
		}
	}

	// api hit to change name, bio
	const handleSubmitProfile = async()=>{
		if(!name.trim() || !bio.trim()){
			return toast.error("Name & Bio Cannot be empty")
		}

		try {
			let res = await updateProfle({name,bio}).unwrap();
			if(res.success){
				toast.success(res.message);
				await refetch();
			}
		} catch (error) {
			toast.error(error?.data?.message || error?.message || "Failed to update profile");
		}	
	}

	const handleUpdatePassword = async()=>{

		// let {existingPassword, newPassword, confirmPassword} = pwdValues;  NOTE
		let {password, newPassword, confirmPassword} = pwdValues;

		if(!password.trim() || !newPassword.trim() || !confirmPassword.trim()){
			return toast.error("All Password fields are required")
		}

		if(newPassword !== confirmPassword){
			return toast.error("Confrim Password doesn't match")
		}

		let data = pwdValues;

		try {
			let res = await updatePassword(data).unwrap();
			if(res.success){
				toast.success(res.message);
				await refetch();
				setPwdValues({
					password : "",
					newPassword :"",
					confirmPassword :""
				})
			}
		} catch (error) {
			toast.error(error?.data?.message || "Failed to update password");
		}
	}

	let handleSocialLinks = (action, value, idx)=>{

		let newValues = [...socialLinks];

		newValues = newValues.map((val, index)=> {
			if(index == idx){
				return {
					...val,
					[action] : value
				}
			}
			return val;
		});
		setSocialLinks(newValues);
	}

	function isValidUrl(url) 
	{
		try {
			const parsedUrl = new URL(url);
			return (
				parsedUrl.protocol === "http:" ||
				parsedUrl.protocol === "https:"
			);
		} catch {
			return false;
		}
	}

	let handleAddSocials = ()=>{

		let isEmpty = socialLinks.some(item => item.handle == "" || item.url?.trim() == "");

		if(isEmpty){
			return toast.error("Dropdown Cannot be empty");
		}

		let invalidIndex = socialLinks.findIndex((item) => !isValidUrl(item.url));
		// console.log("index ", invalidIndex);

		if (invalidIndex !== -1) {
			const invalidItem = socialLinks[invalidIndex];
			// console.log("invalidItem ", invalidItem);
			return toast.error(`Invalid ${invalidItem.handle || "social"} URL`);
		}
	
		let selectedPlatforms = socialLinks.map((item) => item.handle);
		let nextHandle = platforms.find(platform => !selectedPlatforms.includes(platform.value));
		
		if(socialLinks.length ==5){
			return toast.error("Maximum of 5 links allowed.");
		}

		setSocialLinks([...socialLinks, {handle: nextHandle.value, url : ""}]);

	}

	let handleRemoveLinks = (index)=>{
	
		if(socialLinks.length >1){
			let remove = socialLinks.filter((_, idx) => index !==idx);
			setSocialLinks(remove);
		}
	}

	let hanldleSubmitSocialLinks = async()=>{
		try {

			let isEmpty = socialLinks.some(item => item.handle == "" || item.url?.trim() == "");

			if(isEmpty){
				return toast.error("Please Select Handle & URL before submiting");
			}

			let invalidIndex = socialLinks.findIndex((item) => !isValidUrl(item.url));

			if (invalidIndex !== -1) {
				let invalidItem = socialLinks[invalidIndex];
				return toast.error(`Invalid ${invalidItem.handle || "social"} URL`);
			}

			let links = socialLinks.map(val =>{
				return {
					platform: val.handle,
					url : val.url
				}
			});

			let res = await addSocials(links).unwrap();
			// console.log(res);

			if(res.success){
				await refetch();
				toast.success(res?.message);
				setSocialLinks([{handle :"", url :""}]);
			}

		} catch (error) {
			console.log(error);
			toast.error(error?.data?.message || "Failed to Submit Social Links");
		}
	}

	let handleRemoveSocial = async(val)=> {

		try {
			let res = await removeSocials(val).unwrap();

			if(res.success){
				await refetch();
				toast.success(res?.message);
			}
		} catch (error) {
			console.log(error);
			toast.error(error?.data?.message || "Failed to Remove Social Links");
		}
	}

	const handleDeletePopUp = () => {
		toast.custom((t) => (
			<div className={`${t.visible ? "animate-custom-enter" : "animate-custom-leave"} w-full max-w-md rounded-xl bg-white shadow-xl ring-1 ring-black/5`}>
				<div className="p-3">
					<h3 className="text-lg font-semibold text-gray-900">
						Delete Account?
					</h3>

					<p className="mt-2 text-sm text-gray-500">
						Are you sure you want to delete your account?
						This action cannot be undone.
					</p>

					<div className="mt-5 flex justify-end gap-3">
						<button
							onClick={() => toast.dismiss(t.id)}
							className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
						>
							Cancel
						</button>

						<button
							onClick={() => {
								toast.dismiss(t.id);
							  	handleDeleteAccount();
							}}
							className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
						>
							Yes, Delete
						</button>
					</div>
				</div>
			</div>
	), {
		duration: Infinity,
		position: "top-center",
	});
	};

	const handleDeleteAccount = async()=>{
		try {
			let res = await deleteAccount().unwrap();
			if(res.success){
				toast.success(res.message);
				logoutHandler();
				// localStorage.removeItem("token");	
				// navigate("/login")		
				// setTimeout(()=>{
				// 	dispatch(api.util.resetApiState());
				// },1200)
			}
		} catch (error) {
			toast.error(error?.data?.message || "Some Error Occured");
		}
	};
	

	return (
	<main className="min-h-screen bg-base-200 p-4 md:p-8">
		<div className="mx-auto max-w-7xl space-y-8">

			<header className="flex flex-col gap-6 lg:flex-row lg:justify-between lg:items-center">
				<div>
					<h1 className="text-4xl font-bold">Profile</h1>
					<p className="text-base-content/70 mt-1">
						Manage your account and view your activity.
					</p>
				</div>

				<div>
					<Link to={"/home"} className="btn btn-primary btn-outline w-full lg:w-auto">
						<HomeIcon size={18} />
						Home
					</Link>
				</div>				
			</header>

			{/* view profile & logout*/}
			<section className="card bg-base-200 shadow-xl">
				<aside className="card-body">
					<div className="flex flex-col gap-6 lg:flex-row lg:items-start">
						
						<div className="flex justify-center lg:justify-start">
							<div className="avatar">
								<div className="w-28 rounded-full ring ring-primary ring-offset-2 ring-offset-base-200">
									<img
										src={userData?.avatar?.url || "https://i.pravatar.cc/300"}
										alt="Profile"
									/>
								</div>
							</div>
						</div>

						{/* User Info */}
						<div className="flex-1 space-y-2">
							<h2 className="flex items-center gap-2 text-[22px] font-bold">
								<User size={22} className="" />
								{userData?.name || "John Doe"}
							</h2>

							<div className="flex items-center gap-2 text-base-content/80">
								<AtSign size={18} className="" />
								<span>{userData?.username || "dimpu123"}</span>
							</div>

							<div className="flex items-center gap-2 text-base-content/80 break-all">
								<Mail size={18} className="" />
								<span>{userData?.email || "johndoe@gmail.com"}</span>
							</div>

							<div className="flex items-start gap-2 text-base-content/80">
								<BadgeInfo
									size={18}
									className=" mt-1 shrink-0"
								/>

								<p className='italic'>
									{userData?.bio || "NA"}
								</p>
							</div>
						</div>

						{/* Logout */}
						<div className="lg:ml-auto lg:self-start">
							<button onClick={logoutHandler} className="btn btn-error btn-outline w-full lg:w-auto">
								<LogOut size={18} />
								Log out
							</button>
						</div>
					</div>
				</aside>
			</section>

			<section className="grid gap-6 lg:grid-cols-2">

				<div className="space-y-6">
					{/* Edit Profile */}
					<aside className="card bg-base-100 shadow-lg">
						<div className="card-body gap-y-3">
							<h2 className="card-title">
								<Pencil size={18} /> Edit Profile
							</h2>

							<div className="flex flex-col items-center gap-2">
								<div className="avatar">
									<div className="w-24 rounded-full">
										<img src={userData?.avatar?.url || "https://i.pravatar.cc/300"} /> 
									</div>
								</div>

								{userData?.avatar?.createdAt && <span className='text-[11px] text-orange-400'>Last Avatar Updated on {
									dayjs(userData?.avatar?.createdAt).format("D MMM YYYY")} 
								</span>}

								<button className="btn btn-dash btn-sm" onClick={()=> profilePictureRef.current.click()} >
									<Camera size={16} /> Change Avatar
								</button>

								<input
									ref={profilePictureRef}
									type="file"
									accept="image/*"
									className="hidden"
									onChange={handleFileChange}
								/>
							</div>
							 {showModal && selectedImage && (
								<article className="modal-overlay">
									<nav className="modal-content">
										<div className="modal-header">
											<h2>Crop Your New Profile Picture</h2>
											<button className="close-btn" onClick={handleCancel}>×</button>
										</div>
										
										<div className="modal-body">
											<div className="crop-container">
												<ReactCrop
													crop={crop}
													onChange={setCrop}
													onComplete={(cropDimension)=> setCompletedCrop(cropDimension)}
													aspect={1}
													circularCrop
												>
												<img
													ref={cropImageRef}
													src={selectedImage}
													alt="Crop preview"
													className="crop-image"
												/>
												</ReactCrop>
											</div>
										
											<div className="crop-instructions">
												<p>Drag to adjust the crop area</p>
												<p className="hint">Image will be cropped as a circle</p>
											</div>
										</div>
										
										<div className="modal-footer">
											<button 
												className="cancel-btn"
												onClick={handleCancel}												
											>
												Cancel
											</button>
											<button 
												disabled={isBtnLoading}
												className="save-btn"
												onClick={handleChangeAvatar}												
											>
												{isBtnLoading ? "⏳ Saving...": 'Save Changes'}
											</button>
										</div>
									</nav>
								</article>
							)}
							<input
								type="text"
								name='Full Name'
								placeholder="Full Name"								
								value={name}
								onChange={(e)=> {
									let {value} = e.target;
									value = value.charAt(0).toUpperCase() + value.slice(1);
									setName(value);
								}}
								className="input input-accent w-full"
							/>

							<textarea
								className="textarea textarea-accent"
								rows={3}
								name='Bio'
								value={bio}
								maxLength={100}
								onChange={(e)=> {
									let {value} = e.target;
									value = value.charAt(0).toUpperCase() + value.slice(1);
									setBio(value);
								}}
								placeholder="Write your Bio..."
							/>

							<button onClick={handleSubmitProfile} className="btn btn-info w-full">
								Save Changes
							</button>
						</div>
					</aside>

					<aside className="card bg-base-100 shadow-lg">
						<div className="card-body">
							<h2 className="card-title">
								<Share2 size={20} />
								Add Social Links
							</h2>

							{socialLinks.map((val, index)=>(
							<div className="flex items-center gap-2" key={val.handle}>
								<select 
									// defaultValue=""	
									value={val.handle}								
									onChange={(e)=> handleSocialLinks("handle",e.target.value , index)}
									className="select select-secondary w-28 sm:w-28 shrink-0"
								>
									<option disabled value="">
										Select Media
									</option>
									{platforms.map((p, idx) => {
										let isSelected = socialLinks.some((s, idx)=> idx !== index && s.handle == p.value);
										return(
											<option disabled={isSelected} value={p.value} key={idx}>
												{p.label}
											</option>
										)		
									}
									)}										
								</select>
								
								<input
									type="url"	
									value={val.url}								
									onChange={(e)=> handleSocialLinks("url",e.target.value , index)}
									placeholder="Add URL"
									className="input input-secondary flex-1"
								/>
								
								{socialLinks.length>1 && <button
									onClick={()=>handleRemoveLinks(index)}
									className="btn btn-ghost btn-circle btn-sm text-error hover:bg-error/10 shrink-0"
									title="Remove"
								>
									<X size={18} />
								</button>}
							</div>
							))}
							

							<button 
								onClick={handleAddSocials}
								className="btn btn-ghost btn-sm text-primary flex items-center gap-2 self-start"
							>
								<CirclePlus size={16} />
								<span >Add another account</span>
							</button>
							
							<button onClick={hanldleSubmitSocialLinks} className='btn btn-secondary'>
								Submit
							</button>
						</div>
					</aside>

					{/* Storage */}
					<aside className="card bg-base-100 shadow-lg">
						<div className="card-body">
							<h2 className="card-title">
								<HardDrive size={20} />
								Storage
							</h2>

							<div className="space-y-4 mt-3">
								<div className="flex justify-between">
									<span className="flex items-center gap-2">
										<Image size={18} /> Images
									</span>
									<span className="font-semibold">{(userProfileStats?.storage?.images?.bytes/1024).toFixed(2)} kB</span>
								</div>

								<div className="flex justify-between">
									<span className="flex items-center gap-2">
									<Video size={18} /> Videos
									</span>
									<span className="font-semibold">{(userProfileStats?.storage?.videos?.bytes/1024).toFixed(2)} kB</span>									
								</div>

								<div className="flex justify-between">
									<span className="flex items-center gap-2">
										<FileText size={18} /> Documents
									</span>
									<span className="font-semibold">{(userProfileStats?.storage?.documents?.bytes/1024).toFixed(2)} kB</span>									
								</div>

								{/* progress bar in MB */}
								<progress
									className="progress progress-primary w-full"
									value={userProfileStats?.storage?.totalBytes/1024/1024}
									max="100"
								></progress>

								<p className="text-sm text-base-content/70">
									{/* 1.8 GB of 5 GB used */}
									{(userProfileStats?.storage?.totalBytes/1024/1024).toFixed(2)} MB of 100 MB used
								</p>
							</div>
						</div>
					</aside>

					{/*GROUPS  */}
					<aside className="card bg-base-100 shadow-lg">
						<div className="card-body p-5">
							<div className="flex items-center justify-between mb-3">
								<h2 className="card-title text-lg">
									<Users size={20} />Groups
								</h2>

								<div className="badge badge-primary">
									{userGroupData?.length} total
								</div>
							</div>

							<ul className="space-y-1">
								{userGroupData?.map((g) => (
									<li
										key={g._id}
										className="flex items-center justify-between rounded-lg px-0 py-3 hover:bg-base-200 transition-colors"
									>
										<div className="flex items-center gap-3">
											<span className="text-sm font-medium">
												{g.groupName}
											</span>
										</div>

										{g.createdBy == userData._id ? (
											<blockquote>
											<div className="badge badge-info">
												<Crown className="w-3 h-3 text-warning" /> Creator
											</div>
											{/* <span className='block text-xs'> : 12/01/2022</span> */}
											</blockquote>											
										) : (
											<div className="badge badge-success">
												Member
											</div>
										)}
									</li>
								))}
							</ul>
						</div>
					</aside>
				</div>

				<div className="space-y-6">
					
					{/* Password */}
					<aside className="card bg-base-100 shadow-lg">
						<div className="card-body gap-y-3">
							<h2 className="card-title">
								<Lock size={20} />
								Change Password
							</h2>

							<input
								type="password"
								value={pwdValues.password}
								onChange={(e)=> {
									let {value} = e.target;								
									setPwdValues({...pwdValues,password : value})
								}}
								placeholder="Current Password"
								className="input input-warning"
							/>

							<input
								type="password"
								value={pwdValues.newPassword}
								onChange={(e)=> {
									let {value} = e.target;
									setPwdValues({...pwdValues,newPassword : value})
								}}
								placeholder="New Password"
								className="input input-warning"
							/>

							<input
								type="password"
								value={pwdValues.confirmPassword}
								onChange={(e)=> {
									let {value} = e.target;
									setPwdValues({...pwdValues,confirmPassword : value})
								}}
								placeholder="Confirm Password"
								className="input input-warning"
							/>

							{userData?.lastPasswordUpdated && 
								<p className="text-sm text-base-content/60">							
									Password last changed on {dayjs(userData?.lastPasswordUpdated).format("D MMMM YYYY") || "NA"}
								</p>
							}
							<button 
								onClick={handleUpdatePassword}
								className="btn btn-warning w-full"
							>
								Update Password
							</button>
						</div>
					</aside>

					{!!userData?.socials?.length && <aside className="card bg-base-100 shadow-lg">
						<div className="card-body">
							<h2 className="card-title">
								<Link2Icon size={20} />
								Social Information
							</h2>

							<div className="flex flex-wrap gap-3 mt-2">
								{userData?.socials?.map((social) => (
								<div
									key={social.platform}
									className="relative group"
								>
									<a
										href={social.url}
										target="_blank"
										rel="noopener noreferrer"
										className={`badge badge-outline ${
										social.platform === "linkedin"
											? "badge-primary"
											: "badge-secondary"
										} gap-2 px-4 py-3 hover:badge-success`}
									>
										{social.platform}
									</a>

									<button
										onClick={() => handleRemoveSocial(social.platform)}
										className="absolute right-0 -top-3.5
										hidden group-hover:flex
										items-center justify-center
										w-4 h-4 rounded-full
										bg-red-500 text-white
										hover:bg-red-600
										text-xs cursor-pointer
										z-10"
										title="Remove"
									>
										×
									</button>
								</div>
								))}
							</div>
						</div>
					</aside>}

					{/* Account Info*/}
					<aside className="card bg-base-100 shadow-lg">
						<div className="card-body">
							<h2 className="card-title">
								<ShieldCheck size={20} />
								Account Information
							</h2>

							<div className="space-y-4">
								<div className="flex justify-between">
									<span>Email Verified</span>
									<div className="badge badge-success">Verified</div>
								</div>

								<div className="flex justify-between">
									<span>Account Status</span>

									<div className="badge badge-primary">Active</div>
								</div>

								<div className="flex justify-between">
									<span>Member Since</span>
									<span>{dayjs(userData?.createdAt).format("D MMMM YYYY") || "NA"}</span>
								</div>
								<div className="flex justify-between">
									<span>Last Login</span>
									{userData?.previousLogin
										? dayjs(userData?.previousLogin).format("D MMMM YYYY")
										: "NA"
									}
								</div>
							</div>
						</div>
					</aside>

					{/* Statistics */}
					<aside className="card bg-base-100 shadow-lg">
						<div className="card-body">
							<h2 className="card-title">
								<MessageCircle size={20} />
								Chat Statistics
							</h2>

							<div className="stats stats-vertical lg:stats-horizontal shadow">
								<div className="stat">
									<div className="stat-figure text-primary"><MessageCircle /></div>
									<div className="stat-title">Chats</div>
									<div className="stat-value">{userProfileStats?.messages?.individual + userProfileStats?.messages?.group}</div>
								</div>

								{/* <div className="stat">
									<div className="stat-figure text-secondary"><Send /></div>
									<div className="stat-title">Messages</div>
									<div className="stat-value">3.4K</div>
								</div> */}

								<div className="stat">
									<div className="stat-figure text-accent"><Users /></div>
									<div className="stat-title">Contacts</div>
									<div className="stat-value">{userProfileStats?.messages?.uniquePeople}</div>
								</div>
							</div>
						</div>
					</aside>

					{/* Blocked users */}
					{/* <section className="card bg-base-100 shadow-lg">
						<aside className="card-body p-5">
							<div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
								<h2 className="card-title text-lg">
									<UserX size={20} />
									Blocked Users
								</h2>

								<div className="badge badge-error badge-outline">
									{blockedUsers.length} Total
								</div>
							</div>

							<ul className="space-y-1">
								{blockedUsers.map((user) => (
									<li
										key={user}
										className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl px-0 py-2 hover:bg-base-200 transition-all"
									>
										<div className="flex items-center gap-3">										
											<span className="font-medium text-sm break-all">
												{user}
											</span>
										</div>

										<button className="btn btn-sm btn-outline btn-success">
											Unblock
											<ArrowUpRight size={15} />
										</button>
									</li>
								))}
							</ul>
						</aside>
					</section> */}
					
					<section className="shadow-lg">
						<h2 className="text-lg font-semibold text-red-600">
							Delete Account
						</h2>

						<div className="my-4 border-t border-gray-500"></div>

						<p className="mb-5 text-sm leading-relaxed text-gray-200">
							Once you delete your account, there is no going back.
							Please be certain.
						</p>

						<button
							onClick={handleDeletePopUp}
							className="rounded-lg border border-red-500  px-5 py-2 text-sm font-medium text-red-600 transition-all duration-200 hover:bg-red-600 hover:text-white focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2 active:scale-95"
						>
							Delete Account
						</button>
					</section>

				</div>
			</section>
		</div>
	</main>
	);
};

export default UserProfile;
