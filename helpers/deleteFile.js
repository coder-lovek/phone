

const fs=require('fs').promises;
const path=require('path');
const deleteFile=async(filePath)=>{
    try{
        await fs.unlink(filePath)
        console.log("deleted")

    }catch(error){
        
    }
}

module.exports={
    deleteFile
}