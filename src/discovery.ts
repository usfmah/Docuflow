import {Controller,Get,Param,Query,UseGuards,BadRequestException} from '@nestjs/common'
import {createClient} from 'redis'
import {db} from './db.js'
import {Access} from './identity.js'

@Controller('api/v1/workspaces/:workspaceId')
@UseGuards(Access)
export class Discovery {
 private cache=process.env.REDIS_URL?createClient({url:process.env.REDIS_URL,disableOfflineQueue:true,socket:{connectTimeout:500,reconnectStrategy:false}}):null
 async onModuleInit(){
 this.cache?.on('error',()=>console.warn('cache unavailable'))
 await this.cache?.connect().catch(()=>{})
 }
 onApplicationShutdown(){if(this.cache?.isOpen)this.cache.destroy()}
 @Get('search')
 async search(@Param('workspaceId') w:string,@Query('q') q:string){
 if(typeof q!=='string'||!q.trim()||q.length>200)throw new BadRequestException()
 return (await db.query(`SELECT id,title FROM documents WHERE workspace=$1 AND status='INDEXED'
 AND to_tsvector('english',content) @@ websearch_to_tsquery('english',$2) ORDER BY updated DESC,id LIMIT 50`,[w,q])).rows
 }
 @Get('counts')
 async counts(@Param('workspaceId') w:string){
 const key='flow:counts:'+w
 const cached=await this.cache?.get(key).catch(()=>null)
 if(cached)return {source:'cache',counts:JSON.parse(cached)}
 const counts=(await db.query('SELECT status,count(*)::int AS total FROM documents WHERE workspace=$1 GROUP BY status',[w])).rows
 await this.cache?.set(key,JSON.stringify(counts),{EX:10}).catch(()=>{})
 return {source:'database',counts}
 }
}
