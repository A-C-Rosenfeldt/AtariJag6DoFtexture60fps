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
    fix: boolean[]=[false,false] // todo trick with "ends" and "vs" one being null vs they being identical. Or keep separate because it is for logging only
    // so the problem is that I don't maintain cuts of extensions
    log_para=0  // number of parellel lines drawn in the graphical log
    child: ChildrenF = [null, null];
    es: Edge_with_children[];
    vs: Vec3[];  // ends
    orginal:boolean[]; // fix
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
            console.log(this.vs.length , this.es.length)
            this.ToCanvas(log_para,rgb)
            if (this.vs.length != this.es.length){
        // cant see where error comes from. Need log        throw " not the same"
            }
            return;
        }

        // // splits create edge_beam from edge3
        // if (p instanceof  Face_with_children)
        //     this.es=p.es // when I construct this this way before inserting edge, I can clean up Edge3 again

        // useful for decide(), but then they get diluted over all the children
        //if (p instanceof Polygon )
        this.es = p.es.map(e=> (e instanceof Edge_with_children)? e:null ) //_linked //.map(e=> new Edge_with_children(e)) ;
        this.vs=p.vs.slice(0,p.es.length) // todo I think that I tried to be clever and duplicated one vertex (close path)

            console.log(this.vs.length , this.es.length)
            if (this.vs.length != this.es.length){
                throw " not the same"
            }        
        
        this.ToCanvas(this.log_para,this.rgb)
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
            if ((desp==0 && this.es[e].line == prior.line) || ( desp==1 && prior.vs.indexOf(this.vs[e]) >= 0 )) { // meet
                console.log("Meet ", desp)
                // was for debugging edges this.fix[i]=true
                // edge[0] is between vertex[0] and ? [1]                
                for(var desperation=0;desperation<1;desperation++) {
                    let v = e + 1 // other vertices. Perhaps we inherited one of the original vertices
                    for (var i = 0; i < l - 2 ; i++,v++) {
                        if (v > l) v -= l
                        if (!this.orginal[v] && desperation==0) continue;
                        const x: Vec3 = this.vs[v]
                        //if (x != null) {
                            side = Edge_with_children.sign_c(prior.line.normal3d.innerProduct(x)) 
                            return side
                        //}
                    }
                }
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

        children.forEach((child, i) => {
            if (child == null) return
            //console.log(i)
            var p = prior.child[i]  // argument
            // todo: extract this if-block as function for root to also it.
            if (p == null) {
                // prior.child[i] = child
                // Edge_with_children.toCanvasLine(child);
                child.ToCanvas()

            } else {
                // falsch zugeordnet? todo
                child.reach(p)
            }
        })
        //console.log("<")
    }


    private decide(prior: Edge_beam): ChildrenF {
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

        let vertices:Vec3[][]=[]
        let edges:Edge_beam[][]=[]
        for (let i = 0; i < 2 ; i++) { // ss.length
            vertices.push([])
            edges.push([])
        }

        var as_participator=new Edge_beam(prior) // no logging hopefully. Clone . 
        let last = ss[ss.length - 1]
        for (let i = 0; i < ss.length; i++) { // going around ( not tree descent ) . i-- would better align index into vs and es, but does not work with % in C . JRISC does not care, though.
            const current = ss[i]; // when I want the edge to have the index of the vertex it comes from, I should keep this (current line) code because alternatives are bigger. But uh, I need a last_edge variable. Probably this is a hint that forEach really should count down. Then last anything is simply [0] (offset addressing mode is not free on jaguar). And the loop is DEC; JnoCarry . I should get rid of any repeated code. Or is there any other last, current code? Do I think of the old versions?
            // one edge(1) cuts face. Then another edge(2) cuts further. Has not children and no "cutBy". 2 may be dangling. Not cut. Just extended until it hit something
            if (last!=current && current!=0){
                edges[last].push(this.es[i])  // last side, not last index. If this is the first crossing, the push will push it into the spot i. This is arbitrary, but helps with debugging
                let cut:Vec3
                if ( this.es[i] instanceof Edge_with_children && this.es[i].cutbyLine == prior.line.normal3d) { // for my infinite precision floats and memory usage I cannot allow dupes, even if logic would have no problems with this
                    cut = this.es[i].child[0].ends[1];
                }else{ // happens more on sparse screen areas. 
                    // Logging: Let's log this point by drawing a circle around it TODO: cross product -> constructor
                    let l=new Circled()
                    //l.log_para=9 // this shifts lines

                    cut= this.es[i].line.normal3d.crossProduct(prior.line.normal3d, l)
                    if (cut.v[2]<0) cut.Flip() //v= cut.v.map(c=>-c)  // todo: 
                }

                //for (let k = 0; k < 2; k++) 
                {
                    let k=this.es[i].vs[1]== this.vs[i]?0:1; // could edge children run counter the face loop (flipped)?
                    
                    const child0 = this.es[i].child[k];
                    if (child0!=null)
                        {
                    let l = child0.line.normal3d.v        
                            edges[last].push(child0)

                        } // leading to
                    vertices[last].push(cut)                    
                    as_participator.vs[k]=cut  // will be updated twice   // for logging I need to know if this edge is flipped ( the vec3 normal )
                    let l = as_participator.line.normal3d.v
                    edges[current].push(as_participator)  // leading to
                    vertices[current].push(cut)
                    const child1 = this.es[i].child[1 - k];
                    if (child1!=null){
                     l = child1.line.normal3d.v  // only 1 child. The edge pass outputs this if an edge falls completly to one side. Todo: don't waste RAM on this? Store a bit sequence about the complete falls
                    edges[current].push(child1)
                }
                }
            } else {
                let l = this.es[i].line.normal3d.v
                edges[current].push(this.es[i])
            }
            vertices[current].push(this.vs[i])  // edge leading to vertex. Vertex is on the other side

            if (current!=0) last = current            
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

            let f=new Face_with_children(vertices[k],edges[k], this.log_para+2 , rgb)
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

    ToCanvas(log_para = 0, rgb?: number[]){
        const ctx = CanvasObject_flat.ctx
        let shrunk=this.es.map((e,i)=>{            
            let l = e.line.normal3d.v
            let norm= Math.sqrt( l.slice(0,2).reduce((p,c)=>p+c*c,0) )*log_para
            if (e.vs[0]==this.vs[i]){ // flipped
                l[2]-=norm
            }else{
                l[2]+=norm
            }
            return new Vec3([l])
        })

        let point=shrunk.map((s,i)=>{
            let t=shrunk[(i+1)%shrunk.length]
            let point=s.crossProduct(t)
            return point//.normalize()
        })      //push(shrunk[0]) // close
        let i=0

        // in normalize??
        let px=point.map( p=> {
            const v = CanvasHelper.log_view(p.v).v;
            let t:[number,number]=[v[0],v[1]]
            // t[0]=v[0]
            // t[1]=v[1]
            return t
        } );
        rgb[1]=Math.random()
        console.log("rgb",rgb)
        ctx.beginPath()
        ctx.strokeStyle = rgb!=null ? "rgb("+ rgb.map(n=> (Math.max(0,Math.min(1,n))*256) ).join(",") +")"  : '#bbb'
        
        ctx.moveTo(...(px[i++]))
        while(i<px.length) {ctx.lineTo(...(px[i++]))}
            ctx.closePath()
        ctx.stroke()
        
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