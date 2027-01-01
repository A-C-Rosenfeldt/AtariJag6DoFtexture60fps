import { CanvasObject, Vec3, Edge3, LogParallelLines, Circled, SimpleDrawn, CanvasHelper } from "./clipping.js";
import { Polygon} from "./BSP.js";
import {BSPtreeLog,Edge_beam,Edge_with_children} from "./BSP_log.js"

export class CanvasObject_flat extends CanvasObject{}

const canvas: HTMLCanvasElement = document.getElementById("Canvas2dface") as HTMLCanvasElement

{const context = canvas.getContext("2d");
if (!context) throw new Error("Unable to get 2D canvas context");
CanvasObject_flat.ctx = context;}

/*
    For all lines
        I need to norm the xy vector. Add this to z
        get any other vertex to determine sign
            I don't want a long chain, so cuts are not preferable
            I can't use original vertices because they may have no relation to heavily cut sectors

*/

export class BSPtreeFace  {
    root: Face_with_children;
    insertPolygonFace(p: Polygon, bspTree: BSPtreeLog) {
        const n = new Face_with_children(p)
        
            if (this.root == null) {
                this.root = n
                // Edge_with_children.toCanvasLine(n); // Todo: method of first argument

            }
            else {
                //console.log("root")
                // reversed from collection notion (see signature above) because this.root is just the start of a chain of nodes glossed over.
                var child = n.reach(bspTree.root)//, "rgba(0, 156, 204, 0.57)", false) // TODO check that the new vertices due to cuts are shown. Perhaps use the new types.

            }
    }
}


type ChildrenF = [Face_with_children, Face_with_children];

class Edge_withChildren_touchingFace extends Edge_with_children{
    orientation:boolean;
}

class Face_with_children { // needs generic? extends Polygon {
    // Not the ends of the line. I think that I don't need them in the algorithm. Then I should not log them (yet). No phantasy data!
    // In the previous version of this code I tried to be clever with immutable, but here I try out plain old pointers
    //ends: Vec3[]
   // fix: boolean[]=[false,false] // todo trick with "ends" and "vs" one being null vs they being identical. Or keep separate because it is for logging only
    // so the problem is that I don't maintain cuts of extensions
    log_para=0  // number of parellel lines drawn in the graphical log
    child: ChildrenF = [null, null];
    es: Edge_with_children[];
    vs: Vec3[];  // ends
    // orginal:boolean[]; // fix Better: Use bitcount from infinite precision integer class
    rgb: number[];
      
    // My clever short cuts don't work. Just like in the floating point nummeric version and for edges I need "ends". Cut down vertices
    // while cutting still copy from the edges, but I need pointer arithmetic. Index to index based code is unreadable


    constructor(p: Polygon);
    constructor(p: Vec3[], edges?: Edge_beam[], log_para?:number,rgb?:number[]);
    constructor(p: Polygon | Vec3[], edges?: Edge_beam[], log_para=0,rgb=[0.9,0.2,0.9]){ // |Face_with_children

        if (log_para) this.log_para=log_para;
        if (rgb) this.rgb=rgb;        

        if (Array.isArray(p)) {
            // vertices can be moved by mouse or real game
            // back face culling / decide ( better change back color. Culling is bad for debug)
            this.vs = p; // originally, we have real vertices. So inner product is cheap. Still try to reuse one of them because of the transformation chain.
            this.es = (edges ?? []) as unknown as Edge_with_children[];
            
            //this.ToCanvas(log_para,rgb)
            if (this.vs.length != this.es.length){
                console.log("count mismatch on closed path",this.vs.length , this.es.length)
                let _=0
        // cant see where error comes from. Need log        throw " not the same"
            }
            //return;
        }else{

        // // splits create edge_beam from edge3
        // if (p instanceof  Face_with_children)
        //     this.es=p.es // when I construct this this way before inserting edge, I can clean up Edge3 again

        // useful for decide(), but then they get diluted over all the children
        //if (p instanceof Polygon )
        this.es = p.es.map(e=> (e instanceof Edge_with_children)? e:null ) //_linked //.map(e=> new Edge_with_children(e)) ;
        this.vs=p.vs.slice(0,p.es.length) // todo I think that I tried to be clever and duplicated one vertex (close path)

            //console.log(this.vs.length , this.es.length)
            if (this.vs.length != this.es.length){
                throw " not the same"
            }        
        }
        this.ToCanvas(this.log_para,this.rgb)

        this.vs.map( (v,i) => {
            const l=this.vs.length
            const q = (i - 1 + l) % l;
            //const vp=this.vs[q]
            if (!this.es[i]){
                const _=0;
            }

            const matches=this.es[i].vs.map(ev=>this.vs.findIndex(v=>{  // code was buggy before even creating ends 20261229
               if ( v==ev)return true
               const vc= v.v.reduce( (p,c,i)=> p && (c==ev.v[i]), true )
               if (vc) 
                console.warn("Value equal, but not ref equal. Duplicated vertices!!1!")
               return vc
            }))
            //const sor=matches.sort()
            var mir=matches.slice(), okay=false
            for(let j=0;j<2;j++){
                if ((mir[j]==q || mir[j]==-1) && ( mir[1-j]==i || mir[1-j]==-1)) okay=true
                //mir=mir.reverse()
            }
            if (!okay) console.warn("not okay!")
        }  )

    }

    /* looks like I decided to associate(same index) edges with their last vertex
                    es.push(new Edge3(window,"rgb(74, 31, 143)"))
                                    window.shift() // removes the first element. So last==0
            vs.push(window[window.length-1]);    
    */



    private meet(prior: Edge_beam): number {        
        const l = this.es.length; var side = -1
        for(var desp=0;desp<2;desp++) {
        for (var e = 0; e < l; e++) {
            if ((desp==0 && this.es[e].line == prior.line) ) { //  this has to be done in the later loop || ( desp==1 && prior.vs.indexOf(this.vs[e]) >= 0 )) { // meet
                //console.log("Meet ", desp)
                // was for debugging edges this.fix[i]=true
                // edge[0] is between vertex[0] and ? [1]                
                //for(var desperation=0;desperation<1;desperation++) {
                    let v = e + 1 // other vertices. Perhaps we inherited one of the original vertices
                    for (var i = 0; i < l - 2 ; i++,v++) {
                        if (v >= l) v -= l
                        //if (!this.orginal[v] && desperation==0) continue; // Better: collect x[] and sort by bitcount from infinite precision integer class
                        const x: Vec3 = this.vs[v]
                        //if (x != null) {
                            side = Edge_with_children.sign_c(prior.line.normal3d.innerProduct(x)) 
                            return side
                        //}
                    }
                //}
            }
        }
        }
        return side
    }
                // // going by edges 
                // // they have ends. Construction of the tree makes it, that we got T joints. Only one edge is cut.
                // // minimal information is great. The face references these existing edges, we just need to live on the actual node of edge_with_children ( not beam)
                // // only edge with children has ends[]
                // // does not work

                // let meet=1
                // v = e + 1 // other edges.
                // for (var i = 0; i < l - 1 ; i++) {
                //     if (v > l) v -= l
                //     const x: Edge_with_children = this.es[v++]
                //     //if (x != null) {

                //     for (let k=meet;k<2;k++){
                //         // x.vs[k]  do not care
                //         x.ends[k]  // I need to know the cutter.
                //     }
                //     meet=0

                //          side = Edge_with_children.sign_c(prior.line.normal3d.innerProduct(x)) 
                //          break
                //     //}
                // }




    reach(prior: Edge_with_children) {

        var children = this.decide(prior)

        children?.forEach((child, i) => {
            if (child == null) return
            //console.log(i)
            var p = prior.child[i]  // argument
            // todo: extract this if-block as function for root to also it.
            if (p == null) {
                // prior.child[i] = child
                // Edge_with_children.toCanvasLine(child);

                //todo
                // right now my two screens are full of debug information
                // this has to happen on a 3rd screen -- the real output.
                // Or at least a screen about z compare between all the sectors here
                //child.ToCanvas()

            } else {
                // falsch zugeordnet? todo
                child.reach(p)
            }
        })
        //console.log("<")
    }


    private decide(prior: Edge_with_children): ChildrenF {
        var child: ChildrenF = [null, null] 
        var side= this.meet(prior)  // meet an edge. Todo: vertex touches edge
        if (side >=0){
            child[side] = this;
            return child
        }        

        // cut
        var splitter = prior.line.normal3d
        const sides = [0, 0]        

        // perhaps not necessary for more than one vertex
        for (var j = 0; j < this.vs.length; j++) {
            sides[j] = splitter.innerProduct(this.vs[j]) // this hack20261025 only works if you clip everything to a near plane: * Math.sign((this.ends[j].v[2])) // ray pointing backwards. Todo: why ends have wrong sign? It depends on vertex order of cutting edge! But how do I correct it for full 4pi sphere?
        }
        const ss = sides.map(s=>Math.sign(s) ) //Edge_with_children.sign_c(s))

        let vertx:Vec3[][]=[]
        let edges:Edge_beam[][]=[]
        for (let i = 0; i < 2 ; i++) { // ss.length
            vertx.push([])
            edges.push([])
        }

        var as_participator=new Edge_with_children(prior) // no logging hopefully. Clone . 
        let last = ss[ss.length - 1]
        let last_n0 = last // "not 0"
        for(var i=ss.length - 2;i>=0 && last_n0==0;i--){
            last_n0 = ss[i] 
        }
        let curr_n0 =last_n0

        let last_vertex=this.vs[this.vs.length-1] // source
        if (ss.length != this.vs.length) throw "those must be equal"
        //console.log("# {")
        for (let i = 0; i < ss.length; i++) { // going around ( not tree descent ) . i-- would better align index into vs and es, but does not work with % in C . JRISC does not care, though.
            const current = ss[i]; // current when I want the edge to have the index of the vertex it comes from, I should keep this (current line) code because alternatives are bigger. But uh, I need a last_edge variable. Probably this is a hint that forEach really should count down. Then last anything is simply [0] (offset addressing mode is not free on jaguar). And the loop is DEC; JnoCarry . I should get rid of any repeated code. Or is there any other last, current code? Do I think of the old versions?
            if (current!=0) curr_n0 = current
            if (last!=0) last_n0 = last

            // target
            if (last_n0==0 || curr_n0==0){
                let _=0
                console.warn("all vertices on decider edge")
                return
            }
            const vertx_last = vertx[(last_n0+1)/2];
            const edges_last = edges[(last_n0+1)/2]
            const edges_curr = edges[(curr_n0+1)/2];
            const vertx_curr = vertx[(curr_n0+1)/2]       
            //console.log("# "+ last +" -> "+ current)

            const change = Math.abs(current - last);
            // one edge(1) cuts face. Then another edge(2) cuts further. Has not children and no "cutBy". 2 may be dangling. Not cut. Just extended until it hit something
            // same as BSP.ts \ node_perinsert \ decide face
            if (change > 0) //(last!=current && current!=0)
            {
                //let k = this.es[i].vs[1] == this.vs[i] ? 0 : 1; // could edge children run counter the face loop (flipped)? // TODO doe vs have any meaning? what about ends:
                // the code in Edge_WithChildren is pretty clear about the fact, that what we thing of "local" EndPoints of the child as it is, is called "Ends" in my code (class). ends can be vertex ( like a real modelled, transformed vertex), or a cut ( like coming from real edges and then a expensive calculation )
                // But ends of my own edges must match my vertices, all but for the flip because edges can be shared between faces ( dangling edges happen due to splits in grand children in BSP => T-junctions)
                
                //let k =this.es[i].ends[1] == this.vs[i] ? 0 : 1; // for edges for sentimental reasons I kept original vertices. A naive float BSP builder would not. And it was a mistake even here. So now, Ends in children are just vertices on the outside. TODO: rename

                if (change > 1) {

                    // ??? edges_last.push(this.es[i]) //;console.log("# edges_last")  // last side, not last index. If this is the first crossing, the push will push it into the spot i. This is arbitrary, but helps with debugging
                    let cut: Vec3
                    // child[i]=null  todo check wyh
                    // if (this.es[i] instanceof Edge_with_children && this.es[i].cutbyLine == prior.line.normal3d) { // for my infinite precision floats and memory usage I cannot allow dupes, even if logic would have no problems with this
                    cut = this.es[i].split[0]?.ends[1];  // todo: check the splitter for splits because in the edge phase the roles were reversed

                    // } else 
                    if (cut == null) { // happens more on sparse screen areas. 
                        const reverseCut= prior.findCut(this.es[i].line.normal3d)  // prior to face, but posterior to edge
                        //console.log("Found reverseCut",reverseCut?.v)
                        if (reverseCut!=null){
                            cut=reverseCut
                        }else{
                            // Logging: Let's log this point by drawing a circle around it TODO: cross product -> constructor
                            Edge_with_children.toCanvasLine(prior, CanvasObject_flat.ctx)

                            // console.log("over edge", this.es[i].vs.map(v => v.v))
                            // console.log("vertices ", this.vs[i].v, last_vertex.v)

                            //l.log_para=9 // this shifts lines

                            let l = new Circled(canvas.getContext("2d"))

                            cut = this.es[i].line.normal3d.crossProduct(prior.line.normal3d, l)
                            if (cut.v[2] < 0) cut.Flip() //v= cut.v.map(c=>-c)  // todo: 
                        }
                    } else {
                      //  cut.toCanvas("rgb(151, 224, 224)", l)
                    }

                    //for (let k = 0; k < 2; k++) 
                    {
                        // Now in hindsight this looks just like an optimization to store less pointers in RAM
                        // But this code has size. Probably counter-productive. It helped debugging faces at the start
                        let child0 = this.es[i] //children[1-k];
                        let child1 = this.es[i] //children[ k];                        
                        // We only split to later not duplicate the cut calculation. But if this edge wasn't split further, why pretend. "Premature optimization"
                        if (this.es[i].split) {  // JS falsy still feels weird to me
                            //console.log("split found");
                            const children = this.es[i].split
                            const k=this.deFlipEdge(i)
                            if (children[1-k]) child0 = children[1-k];
                            if (children[ k]) child1 = children[ k];
                        }else console.log("split not found");

                        if (child0 == null) console.warn("child0==0. This happens because all edges, even leafs, split all faces. But the edges of the face are not split") // Todo: always check if this is the case here
                            //let l = child0.line.normal3d.v
                            edges_last.push(child0 ?? this.es[i]) //;console.log("# edges_last",child0.ends[0].v,child0.ends[1].v)  // for debugging: Is the algorithm buggy, or the cache. Child==0 

                        //} // leading to
                        vertx_last.push(cut) //;console.log("# vertx_last",cut.v)
                        as_participator.ends[1-(curr_n0+1)/2] = cut  // will be updated twice // todo: this k is not really defined. Need to take sign into account  // for logging I need to know if this edge is flipped ( the vec3 normal )
                        edges_curr.push(as_participator) //;console.log("# edges_curr",as_participator.ends[0].v,as_participator.ends[1].v)   // leading to
                        //let l = as_participator.line.normal3d.v
                        
                        vertx_curr.push(cut) //;console.log("# vertx_curr",cut.v)

                        if (child1 == null) console.warn("child1==0")
                            //l = child1.line.normal3d.v  // only 1 child. The edge pass outputs this if an edge falls completly to one side. Todo: don't waste RAM on this? Store a bit sequence about the complete falls
                            edges_curr.push(child1 ?? this.es[i]) //;console.log("# edges_curr",child1.ends[0].v,child1.ends[1].v)
                        //}
                    }
                } else {
                    if (Math.abs(current - last_n0) > 1) {
                        //let k = this.es[i].vs[1] == this.vs[i] ? 0 : 1; // could edge children run counter the face loop (flipped)?
                        as_participator.ends[1-(curr_n0+1)/2] = last_vertex // todo: this k is not really defined  // will be updated twice   // for logging I need to know if this edge is flipped ( the vec3 normal )
                        edges_curr.push(as_participator)  //;console.log("# edges_curr",as_participator.ends[0].v,as_participator.ends[1].v) // leading to ..
                        vertx_curr.push(last_vertex)  //;console.log("# vertx_curr",last_vertex.v)// .. vertex
                    } // I need to wait until now to know if we actually cross the border or bounce back 

                    if (! edges_curr){
                        let _=0
                    }
                    edges_curr.push(this.es[i]) //;console.log("# edges_curr",this.es[i].ends[0].v,this.es[i].ends[1].v)
                }
            }else{
                edges_curr.push(this.es[i]) //;console.log("# edges_curr",this.es[i].ends[0].v,this.es[i].ends[1].v)
            }

            last_vertex=this.vs[i]
            vertx_curr.push(this.vs[i])  //;console.log("# vertx_curr",this.vs[i].v) // edge leading to vertex. Vertex is on the other side
            last = current            
        }

        for(let k=0;k<2;k++){
            if (edges[k].length==0)    {
                child[1-k] = this;
                return child                
            } 
        }

        for(let k=0;k<2;k++){
            if (! this.rgb ) throw "I cant debug undefined";
            const rgb = this.rgb?.map( (c,i)=> Math.abs(k*2-i)==0 ? c : c-0.2 );

            let f=new Face_with_children(vertx[k],edges[k], this.log_para+2 , rgb)
            child[k]=f
        }        
        return child

        //edges.map(e=>e.length==0).reduce((p,c)=> p || c,false)
        
        // if (edges.length==0) {
        //     //const side = s0 ? 1 : 0
        //     child[value] = this; // this looks weird todo "admit themselves to the hospital"
        //     return child
        // }       
    }

    private deFlipEdge(i: number):number {
        
            let k = -1;
            for (let j = 0; j < 2; j++) {
                if (!this.es[i].ends) {
                    console.log("edges w/o ends");
                    if (this.es[i].vs[j] == this.vs[i]) {
                        console.log("catch");
                        k = j;
                    }
                    let _ = 0;
                } else {
                    if (this.es[i].ends[j] == this.vs[i]) {
                        //console.log("snatch")
                        k = j;
                    } // ends go through slice. Uh I should check that items don't go through slice. TODO: have a vertex comparator which first compares refs and then values ( values are not rounded in my simple examples aka unit tests)
                    else {
                        if (this.es[i].ends[j].v.every((c, p) => c == this.vs[i].v[p])) {
                            console.warn("value equal while not ref equal");
                            let _ = 0;
                        } else {
                            //console.log("ends ", this.es[i].ends[j].v)
                            //console.log("facv ", this.vs[i].v)
                            let _ = 0;
                        }
                    }
                }
            }
            if (k == -1) {
                //console.log("Edge was not split");

                //k=0 // may need this for cirular order??
            }
        return k
    }

    ToCanvas(log_para = 0, rgb?: number[]){
        const ctx = CanvasObject_flat.ctx
        let shrunk=this.es.filter(e=>e).  // todo: just for debugging. This should not happen
        map((e,i)=>{         
            if (!e) {
                console.warn("e and line is missing")  
                return new Vec3([[0,1,1]])
            }
            let l = e? e.line.normal3d.v.slice() : [0,1,1]
            let norm= Math.sqrt( l.slice(0,2).reduce((p,c)=>p+c*c,0) )*log_para
            if ((e.ends??e.vs)[0]==this.vs[i]){ // flipped
                l[2]-=norm
            }else{                
                if ((e.ends??e.vs)[1]==this.vs[i]){
                    l[2]+=norm
                }else{                    
                    // Feels so weird to invest in a debug view. But the gist is great: reuse the edge.line ! Don't let cuts add digits to it!
                    // this inner product is throw away and only calculated up the precision needed for a decision
                    const s=this.vs.length
                    const from=this.vs[(i+s-1)%s]
                    const forward=from.crossProduct(this.vs[i])
                    const c=(e.vs)
                    const dut=c[0].crossProduct(c[1])
                    const aligned=dut.innerProduct(forward)
                    const si=Math.sign(aligned)
                    //console.log("sign ",si);//warn("todo: We want the direction of the splitter. As participator. Also faces get split by deeper nodes than edges")

                    l[2]+=norm * si
                }
            }
            return new Vec3([l])
        })

        let point=shrunk.map((s,i)=>{
            let t=shrunk[(i+1)%shrunk.length]
            let point=s.crossProduct(t)
            return point//.normalize()
        })      //push(shrunk[0]) // close
      

        // in normalize??
        let px=point.map( p=> {
            const v = CanvasHelper.log_view(p.v).v;
            let t:[number,number]=[v[0],v[1]]
            // t[0]=v[0]
            // t[1]=v[1]
            return t
        } );

        let shrunkz=this.es.filter(e=>e).map((e,i)=>{            
            let l = e.line.normal3d.v.slice()
            // let norm= Math.sqrt( l.slice(0,2).reduce((p,c)=>p+c*c,0) )*log_para
            // if (e.vs[0]==this.vs[i]){ // flipped
            //     l[2]-=norm
            // }else{
            //     l[2]+=norm
            // }
            return new Vec3([l])
        })

        let pointz=shrunkz.map((s,i)=>{
            let t=shrunk[(i+1)%shrunk.length]
            let point=s.crossProduct(t)
            return point//.normalize()
        })      //push(shrunk[0]) // close
      

        // in normalize??
        let pz=pointz.map( p=> {
            const v = CanvasHelper.log_view(p.v).v;
            let t:[number,number]=[v[0],v[1]]
            // t[0]=v[0]
            // t[1]=v[1]
            return t
        } );        

        let py=this.vs.filter(e=>e).map( p=> {
            const v = CanvasHelper.log_view(p.v).v;
            let t:[number,number]=[v[0],v[1]]
            // t[0]=v[0]
            // t[1]=v[1]
            return t
        } );

        let i=0;

                ctx.beginPath()
        ctx.strokeStyle = "#0f0" // rgb!=null ? "rgb("+ rgb.map(n=> (Math.max(0,Math.min(1,n))*256) ).join(",") +")"  : '#bbb'
           i=0
        ctx.moveTo(...(py[i++]))
        while(i<py.length) {ctx.lineTo(...(py[i++]))}
            ctx.closePath()
        ctx.stroke()


        if (rgb==null) rgb=[200,200,200]  
                  rgb[1]=Math.random()
        //console.log("rgb",rgb)
        ctx.beginPath()
        ctx.strokeStyle = rgb!=null ? "rgb("+ rgb.map(n=> (Math.max(0,Math.min(1,n))*256) ).join(",") +")"  : '#bbb'
           i=0
        ctx.moveTo(...(px[i++]))
        while(i<px.length) {ctx.lineTo(...(px[i++]))}
            ctx.closePath()
        ctx.stroke()


        
        // ctx.beginPath()
        // ctx.strokeStyle = rgb!=null ? "rgb("+ rgb.map(n=> (Math.max(0,Math.min(1,n))*256) ).join(",") +")"  : '#bbb'
        //    i=0
        // ctx.moveTo(...(pz[i++]))
        // while(i<pz.length) {ctx.lineTo(...(pz[i++]))}
        //     ctx.closePath()
        // ctx.stroke()        



    }
}


class BSPtreeLogFace extends BSPtreeLog {
//Polygons share edges. I don't want class Edge3 to know about this. I may want to remove polygons, so this hmm. Anyway, Later I will have meshes and insert all edges of the mesh and then all faces.
// Just to avoid akward debugging ( for some reason, nothing crashed on duplicates. Is there some code already deep inside?)
alreadyInserted : Edge3[]=[]

override    insertPolygonEdgeByEdge(p: Polygon, ID: number) {

        var pe=new Face_with_children(p) // can't fully construct here

        //const n = new BSPnode_perInsert(ID)
        let backward=p.vs.length-2; // edge has index of vertex it is coming to
        p.es.forEach((e,i) => {

            if (this.alreadyInserted.findIndex(a=>a==e) >=0 ) return ;

            //let en = new BSPnode_edge(e)   not compatible with 3d math
            const b = new Edge_beam(e)
            const n = new Edge_withChildren_touchingFace(b)

            // edge has index of vertex it is coming to. Todo: check the face splitter loop if this can be changed
            let flipped_atLoad=p.vs[i] != e.vs[1]  // the loader understands reference to used edges, takes it two edges, but fips vs when wrong orientation.

            // Dragging the vertices might have destroyed the correct orientation?
            let forward=(i+1)%p.vs.length 
            let chosenVertex=i < backward ? backward:forward  // for a triangle, we need 3 vertices: this will hold: forward == backward at first. Forward cycles
            let flipped_afterDrag=n.line.normal3d.innerProduct(  p.vs[chosenVertex ] ) <0 // "negative flag"  // todo:stick
            if (flipped_atLoad!=flipped_afterDrag) return // though when all are flipped, we could show the back-side

            // override for ~face. Hook in edge?
            pe.es.push(n) // bi-directional link

            // So I thought about DontRepeatYourself, but found no easy way out. This is a rather generic null check. I do it on root an leaf. Root is just different ( see properties ). The first edge loaded needs to go somewhere. I need an object in the loader: the tree.
            //  Yeah, C-strings are just a pointer to the first char, but we moved on to C++ and Rust. It is like this nasty default initialisation of properties. It is still KISS!
            if (this.root == null) {
                this.root = n
                Edge_with_children.toCanvasLine(n); // Todo: method of first argument
            }
            else {
                //console.log("root")
                // reversed from collection notion (see signature above) because this.root is just the start of a chain of nodes glossed over.
                var child = n.reach(this.root)//, "rgba(0, 156, 204, 0.57)", false) // TODO check that the new vertices due to cuts are shown. Perhaps use the new types.

            }
        })
    }
}