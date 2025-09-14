import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { X, Plus, Save, User, Briefcase, Star, Calendar } from "lucide-react";

const availabilityOptions = [
  { value: "available", label: "Available" },
  { value: "busy", label: "Busy" },
  { value: "out_of_office", label: "Out of Office" },
  { value: "part_time", label: "Part Time" },
];

const skillLevelOptions = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
  { value: "expert", label: "Expert" },
];

interface UserSkill {
  id?: string;
  skillName: string;
  level: string;
  yearsOfExperience: number;
  lastUsed: string | null;
  certifications: string[];
}

interface ProfileData {
  firstName: string;
  lastName: string;
  bio: string | null;
  location: string | null;
  maxCapacity: number;
  availability: string;
  skills: string[];
}

interface ProfileEditFormProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  currentData: {
    firstName: string;
    lastName: string;
    bio: string | null;
    location: string | null;
    maxCapacity: number;
    availability: string;
    skills: string[];
  };
  userSkills: UserSkill[];
}

const profileSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  bio: z.string().nullable(),
  location: z.string().nullable(),
  maxCapacity: z.number().min(1, "Capacity must be at least 1").max(50, "Capacity cannot exceed 50"),
  availability: z.string().min(1, "Availability is required"),
  skills: z.array(z.string()).default([]),
});

type ProfileFormData = z.infer<typeof profileSchema>;

export default function ProfileEditForm({ isOpen, onClose, userId, currentData, userSkills }: ProfileEditFormProps) {
  const { toast } = useToast();
  const [newSkill, setNewSkill] = useState("");
  const [skills, setSkills] = useState<UserSkill[]>(userSkills);
  const [showSkillForm, setShowSkillForm] = useState(false);
  const [newSkillData, setNewSkillData] = useState<Omit<UserSkill, "id">>({
    skillName: "",
    level: "beginner",
    yearsOfExperience: 0,
    lastUsed: null,
    certifications: [],
  });

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: currentData.firstName || "",
      lastName: currentData.lastName || "",
      bio: currentData.bio || "",
      location: currentData.location || "",
      maxCapacity: currentData.maxCapacity || 10,
      availability: currentData.availability || "available",
      skills: currentData.skills || [],
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: (data: ProfileFormData) => 
      apiRequest("PATCH", `/api/profiles/${userId}`, data),
    onSuccess: () => {
      toast({
        title: "Profile updated",
        description: "Your profile has been successfully updated.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/profiles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/profiles", userId] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/team-workload-capacity"] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Error updating profile",
        description: error.message || "Failed to update profile. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateSkillsMutation = useMutation({
    mutationFn: (skillsData: UserSkill[]) => 
      apiRequest("PATCH", `/api/profiles/${userId}/skills`, { skills: skillsData }),
    onSuccess: () => {
      toast({
        title: "Skills updated",
        description: "Your skills have been successfully updated.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/profiles", userId] });
    },
    onError: (error: any) => {
      toast({
        title: "Error updating skills",
        description: error.message || "Failed to update skills. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = async (data: ProfileFormData) => {
    try {
      // Update profile basic data
      await updateProfileMutation.mutateAsync(data);
      
      // Update skills if they were modified
      if (skills.length !== userSkills.length || 
          skills.some((skill, index) => JSON.stringify(skill) !== JSON.stringify(userSkills[index]))) {
        await updateSkillsMutation.mutateAsync(skills);
      }
    } catch (error) {
      console.error("Error updating profile:", error);
    }
  };

  const addSkill = (skillName: string) => {
    if (skillName && !form.getValues("skills").includes(skillName)) {
      const currentSkills = form.getValues("skills");
      form.setValue("skills", [...currentSkills, skillName]);
    }
    setNewSkill("");
  };

  const removeSkill = (skillToRemove: string) => {
    const currentSkills = form.getValues("skills");
    form.setValue("skills", currentSkills.filter(skill => skill !== skillToRemove));
  };

  const addDetailedSkill = () => {
    if (newSkillData.skillName.trim()) {
      setSkills(prev => [...prev, { ...newSkillData, id: Math.random().toString() }]);
      setNewSkillData({
        skillName: "",
        level: "beginner",
        yearsOfExperience: 0,
        lastUsed: null,
        certifications: [],
      });
      setShowSkillForm(false);
    }
  };

  const removeDetailedSkill = (skillId: string) => {
    setSkills(prev => prev.filter(skill => skill.id !== skillId));
  };

  const addCertification = (skillId: string, certification: string) => {
    if (certification.trim()) {
      setSkills(prev => prev.map(skill => 
        skill.id === skillId 
          ? { ...skill, certifications: [...skill.certifications, certification] }
          : skill
      ));
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            Edit Profile
          </DialogTitle>
          <DialogDescription>
            Update your profile information, skills, and availability settings.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            {/* Basic Information */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Basic Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name</FormLabel>
                        <FormControl>
                          <Input {...field} data-testid="input-first-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name</FormLabel>
                        <FormControl>
                          <Input {...field} data-testid="input-last-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          value={field.value || ""} 
                          placeholder="e.g., San Francisco, CA"
                          data-testid="input-location"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="bio"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bio</FormLabel>
                      <FormControl>
                        <Textarea 
                          {...field} 
                          value={field.value || ""} 
                          placeholder="Tell us about yourself..."
                          className="min-h-[80px]"
                          data-testid="input-bio"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Work Configuration */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Briefcase className="w-4 h-4" />
                  Work Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="maxCapacity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Maximum Task Capacity</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            {...field} 
                            onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                            min={1}
                            max={50}
                            data-testid="input-max-capacity"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="availability"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Availability Status</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-availability">
                              <SelectValue placeholder="Select availability" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {availabilityOptions.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Skills Management */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Star className="w-4 h-4" />
                  Skills Management
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Quick Skills */}
                <div>
                  <Label className="text-sm font-medium">Quick Skills</Label>
                  <div className="flex gap-2 mt-2">
                    <Input
                      placeholder="Add a skill..."
                      value={newSkill}
                      onChange={(e) => setNewSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSkill(newSkill);
                        }
                      }}
                      data-testid="input-new-skill"
                    />
                    <Button 
                      type="button" 
                      onClick={() => addSkill(newSkill)}
                      data-testid="button-add-skill"
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {form.watch("skills").map((skill, index) => (
                      <Badge 
                        key={index} 
                        variant="secondary" 
                        className="flex items-center gap-1"
                        data-testid={`skill-badge-${index}`}
                      >
                        {skill}
                        <button
                          type="button"
                          onClick={() => removeSkill(skill)}
                          className="ml-1 hover:bg-destructive hover:text-destructive-foreground rounded-full p-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* Detailed Skills */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <Label className="text-sm font-medium">Detailed Skills</Label>
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm"
                      onClick={() => setShowSkillForm(!showSkillForm)}
                      data-testid="button-add-detailed-skill"
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Add Detailed Skill
                    </Button>
                  </div>

                  {showSkillForm && (
                    <Card className="mb-4">
                      <CardContent className="p-4 space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <Input
                            placeholder="Skill name"
                            value={newSkillData.skillName}
                            onChange={(e) => setNewSkillData(prev => ({ ...prev, skillName: e.target.value }))}
                            data-testid="input-detailed-skill-name"
                          />
                          <Select 
                            value={newSkillData.level} 
                            onValueChange={(value) => setNewSkillData(prev => ({ ...prev, level: value }))}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {skillLevelOptions.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <Input
                            type="number"
                            placeholder="Years of experience"
                            value={newSkillData.yearsOfExperience}
                            onChange={(e) => setNewSkillData(prev => ({ 
                              ...prev, 
                              yearsOfExperience: parseInt(e.target.value) || 0 
                            }))}
                            min={0}
                            max={50}
                          />
                          <Input
                            type="date"
                            value={newSkillData.lastUsed || ""}
                            onChange={(e) => setNewSkillData(prev => ({ 
                              ...prev, 
                              lastUsed: e.target.value || null 
                            }))}
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button 
                            type="button" 
                            onClick={addDetailedSkill}
                            size="sm"
                            data-testid="button-save-detailed-skill"
                          >
                            Add Skill
                          </Button>
                          <Button 
                            type="button" 
                            variant="outline" 
                            onClick={() => setShowSkillForm(false)}
                            size="sm"
                          >
                            Cancel
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  <div className="space-y-3">
                    {skills.map((skill) => (
                      <Card key={skill.id}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <h4 className="font-medium">{skill.skillName}</h4>
                                <Badge variant="outline" className="capitalize">
                                  {skill.level}
                                </Badge>
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {skill.yearsOfExperience} years experience
                                {skill.lastUsed && ` • Last used: ${new Date(skill.lastUsed).toLocaleDateString()}`}
                              </div>
                              {skill.certifications && skill.certifications.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {skill.certifications.map((cert, index) => (
                                    <Badge key={index} variant="outline" className="text-xs">
                                      {cert}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeDetailedSkill(skill.id!)}
                              data-testid={`button-remove-skill-${skill.id}`}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </form>
        </Form>

        <DialogFooter>
          <Button 
            type="button" 
            variant="outline" 
            onClick={onClose}
            data-testid="button-cancel"
          >
            Cancel
          </Button>
          <Button 
            onClick={form.handleSubmit(handleSubmit)}
            disabled={updateProfileMutation.isPending || updateSkillsMutation.isPending}
            data-testid="button-save-profile"
          >
            {updateProfileMutation.isPending || updateSkillsMutation.isPending ? (
              <>Saving...</>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                Save Changes
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}